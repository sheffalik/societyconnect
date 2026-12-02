
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  FlatList,
  Image,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";

import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";

import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";

import {
  addDoc,
  collection,
  serverTimestamp,
} from "firebase/firestore";

import { auth } from "../firebase/auth";
import { db } from "../firebase/firebaseConfig";

const NAVY = "#14213D";
const GREEN = "#2E9E5B";
const RED = "#D93B3B";
const GRAY = "#6B7280";

const CATEGORY_OPTIONS = [
  "Water",
  "Electricity",
  "Lift",
  "Security",
  "Parking",
  "Cleanliness",
  "Other",
];

const SUB_CATEGORY_OPTIONS: Record<string, string[]> = {
  Water: ["Leakage", "No Water Supply", "Low Pressure", "Other"],
  Electricity: ["Power Outage", "Street Light", "Meter Issue", "Other"],
  Lift: ["Lift Not Working", "Stuck", "Noise", "Other"],
  Security: ["Guard", "Gate", "Visitor", "Other"],
  Parking: ["Unauthorized Parking", "Vehicle Damage", "Other"],
  Cleanliness: ["Garbage", "Common Area", "Pest Control", "Other"],
  Other: ["General Issue"],
};

const LOCATION_OPTIONS = [
  "My Flat",
  "Lobby",
  "Lift",
  "Parking",
  "Garden",
  "Clubhouse",
  "Terrace",
  "Other",
];

const showAlert = (title: string, message: string) => {
  if (Platform.OS === "web") {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

type SelectFieldProps = {
  label: string;
  placeholder: string;
  value: string | null;
  options: string[];
  required?: boolean;
  disabled?: boolean;
  onSelect: (value: string) => void;
};

const SelectField = ({
  label,
  placeholder,
  value,
  options,
  required,
  disabled,
  onSelect,
}: SelectFieldProps) => {
  const [visible, setVisible] = useState(false);

  return (
    <>
      <Text style={styles.label}>
        {label}
        {required && <Text style={{ color: RED }}> *</Text>}
      </Text>

      <TouchableOpacity
        style={[styles.selectBox, disabled && { opacity: 0.45 }]}
        onPress={() => {
          if (!disabled) setVisible(true);
        }}
      >
        <Text
          style={[
            styles.selectText,
            !value && { color: "#9CA3AF" },
          ]}
        >
          {value || placeholder}
        </Text>

        <Ionicons name="chevron-down" size={18} color={GRAY} />
      </TouchableOpacity>

      <Modal visible={visible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setVisible(false)}
        >
          <View style={styles.modalBox}>
            <FlatList
              data={options}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.option}
                  onPress={() => {
                    onSelect(item);
                    setVisible(false);
                  }}
                >
                  <Text style={styles.optionText}>{item}</Text>

                  {value === item && (
                    <Ionicons
                      name="checkmark"
                      size={18}
                      color={GREEN}
                    />
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

export default function RaiseComplaintScreen() {
  const [category, setCategory] = useState<string | null>(null);
  const [subCategory, setSubCategory] = useState<string | null>(null);
  const [location, setLocation] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitStep, setSubmitStep] = useState("");

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handleCategory = (value: string) => {
    setCategory(value);
    setSubCategory(null);
  };

  const pickImage = async () => {
    if (photos.length >= 3) {
      showAlert("Limit Reached", "Maximum 3 photos allowed.");
      return;
    }

    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      showAlert(
        "Permission Needed",
        "Please allow gallery permission."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });

    if (!result.canceled) {
      setPhotos((prev) => [...prev, result.assets[0].uri]);
    }
  };

  const removePhoto = (uri: string) => {
    setPhotos((prev) => prev.filter((x) => x !== uri));
  };

  const withTimeout = <T,>(
    promise: Promise<T>,
    ms: number,
    label: string
  ): Promise<T> => {
    let timer: ReturnType<typeof setTimeout>;

    const timeout = new Promise<T>((_, reject) => {
      timer = setTimeout(
        () =>
          reject(
            new Error(
              `${label} timed out. Check your internet connection.`
            )
          ),
        ms
      );
    });

    return Promise.race([promise, timeout]).finally(() =>
      clearTimeout(timer)
    );
  };

  // Firestore has a 1 MiB document limit.
  // Keep the image data small to leave room for the complaint fields.
  const MAX_PHOTO_CHARS = 180 * 1024;
  const MAX_TOTAL_PHOTO_CHARS = 550 * 1024;

  const compressAndEncodeImage = async (
    uri: string
  ): Promise<string> => {
    const compressionOptions = [
      { width: 800, quality: 0.35 },
      { width: 640, quality: 0.3 },
      { width: 500, quality: 0.25 },
      { width: 400, quality: 0.2 },
    ];

    for (const option of compressionOptions) {
      const manipulated = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: option.width } }],
        {
          compress: option.quality,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        }
      );

      if (!manipulated.base64) {
        throw new Error(
          "Could not process the photo. Please try again."
        );
      }

      const dataUri = `data:image/jpeg;base64,${manipulated.base64}`;

      if (dataUri.length <= MAX_PHOTO_CHARS) {
        return dataUri;
      }
    }

    throw new Error(
      "This photo is too large to save. Please choose a smaller photo and try again."
    );
  };

  const handleSubmit = async () => {
    if (!category) {
      showAlert("Missing", "Select category.");
      return;
    }

    if (!subCategory) {
      showAlert("Missing", "Select sub category.");
      return;
    }

    if (!location) {
      showAlert("Missing", "Select location.");
      return;
    }

    if (!description.trim()) {
      showAlert("Missing", "Enter description.");
      return;
    }

    const user = auth.currentUser;

    if (!user) {
      showAlert("Session Expired", "Please login again.");
      router.replace("/login");
      return;
    }

    try {
      setSubmitting(true);

      const processedPhotos: string[] = [];

      for (let i = 0; i < photos.length; i++) {
        setSubmitStep(
          `Processing photo ${i + 1} of ${photos.length}...`
        );

        const encoded = await compressAndEncodeImage(photos[i]);
        processedPhotos.push(encoded);
      }

      const totalPhotoSize = processedPhotos.reduce(
        (total, photo) => total + photo.length,
        0
      );

      if (totalPhotoSize > MAX_TOTAL_PHOTO_CHARS) {
        throw new Error(
          "The selected photos are too large together. Please remove one photo and try again."
        );
      }

      setSubmitStep("Saving complaint...");

      const complaintNumber =
        "CMP-" + Math.floor(1000 + Math.random() * 9000);

      await withTimeout(
        addDoc(collection(db, "complaints"), {
          complaintId: complaintNumber,
          memberId: user.uid,
          email: user.email,
          category,
          subCategory,
          location,
          description,
          photoUrls: processedPhotos,
          priority: "Normal",
          status: "Pending",
          assignedTo: "",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          timeline: [
            {
              title: "Complaint Submitted",
              time: new Date().toISOString(),
            },
          ],
        }),
        15000,
        "Saving complaint"
      );

      showAlert("Success", "Complaint submitted successfully.");
      router.replace("/dashboard");
    } catch (e: any) {
      console.log(e);
      showAlert("Error", e.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
      setSubmitStep("");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />

      <LinearGradient
        colors={["#ffffff", "#F5F9F6"]}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons
            name="chevron-back"
            size={24}
            color={NAVY}
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Raise Complaint</Text>

        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.body}
      >
        <Animated.View
          style={{
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          }}
        >
          <SelectField
            label="Category"
            required
            placeholder="Select Category"
            value={category}
            options={CATEGORY_OPTIONS}
            onSelect={handleCategory}
          />

          <SelectField
            label="Sub Category"
            required
            placeholder="Select Sub Category"
            value={subCategory}
            options={
              category ? SUB_CATEGORY_OPTIONS[category] : []
            }
            disabled={!category}
            onSelect={setSubCategory}
          />

          <SelectField
            label="Location"
            required
            placeholder="Select Location"
            value={location}
            options={LOCATION_OPTIONS}
            onSelect={setLocation}
          />

          <Text style={styles.label}>
            Description
            <Text style={{ color: RED }}> *</Text>
          </Text>

          <View style={styles.textAreaContainer}>
            <TextInput
              style={styles.textArea}
              placeholder="Describe your issue..."
              placeholderTextColor="#9CA3AF"
              multiline
              value={description}
              onChangeText={setDescription}
            />
          </View>

          <Text style={styles.label}>Photos</Text>

          <View style={styles.photoContainer}>
            {photos.map((uri) => (
              <View key={uri} style={styles.photoBox}>
                <Image
                  source={{ uri }}
                  style={styles.photo}
                />

                <TouchableOpacity
                  style={styles.removeBtn}
                  onPress={() => removePhoto(uri)}
                >
                  <Ionicons
                    name="close"
                    size={12}
                    color="#fff"
                  />
                </TouchableOpacity>
              </View>
            ))}

            {photos.length < 3 && (
              <TouchableOpacity
                style={styles.addPhoto}
                onPress={pickImage}
              >
                <Ionicons
                  name="camera"
                  size={26}
                  color={NAVY}
                />

                <Text style={styles.addText}>Add</Text>
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            disabled={submitting}
            onPress={handleSubmit}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={[NAVY, GREEN]}
              style={styles.submitButton}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitText}>
                  Submit Complaint
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {submitting && submitStep !== "" && (
            <Text style={styles.submitStepText}>
              {submitStep}
            </Text>
          )}
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 15,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: NAVY,
  },

  body: {
    paddingHorizontal: 22,
    paddingBottom: 40,
  },

  label: {
    marginTop: 18,
    marginBottom: 8,
    fontSize: 14,
    fontWeight: "600",
    color: NAVY,
  },

  selectBox: {
    backgroundColor: "#fff",
    borderRadius: 14,
    height: 52,
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: {
      width: 0,
      height: 3,
    },
    elevation: 3,
  },

  selectText: {
    fontSize: 15,
    color: NAVY,
    flex: 1,
  },

  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.35)",
  },

  modalBox: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: "60%",
  },

  option: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: "#ECECEC",
  },

  optionText: {
    fontSize: 15,
    color: NAVY,
  },

  textAreaContainer: {
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 12,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: {
      width: 0,
      height: 3,
    },
    elevation: 3,
  },

  textArea: {
    minHeight: 110,
    fontSize: 15,
    textAlignVertical: "top",
    color: NAVY,
  },

  photoContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 8,
  },

  photoBox: {
    position: "relative",
  },

  photo: {
    width: 82,
    height: 82,
    borderRadius: 12,
  },

  removeBtn: {
    position: "absolute",
    right: -6,
    top: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: RED,
    justifyContent: "center",
    alignItems: "center",
  },

  addPhoto: {
    width: 82,
    height: 82,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#D6D6D6",
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FAFAFA",
  },

  addText: {
    marginTop: 5,
    fontSize: 12,
    fontWeight: "600",
    color: NAVY,
  },

  submitButton: {
    marginTop: 35,
    height: 55,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: NAVY,
    shadowOpacity: 0.25,
    shadowRadius: 15,
    shadowOffset: {
      width: 0,
      height: 8,
    },
    elevation: 6,
  },

  submitText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },

  submitStepText: {
    marginTop: 10,
    textAlign: "center",
    fontSize: 13,
    color: GRAY,
  },
});
