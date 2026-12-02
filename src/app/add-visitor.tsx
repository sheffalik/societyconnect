
import React, { useEffect, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  ActivityIndicator,
  Modal,
  FlatList,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { onAuthStateChanged } from "firebase/auth";
import {
  addDoc,
  collection,
  getDocs,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";

import { auth } from "../firebase/auth";
import { db } from "../firebase/firestore";

const NAVY = "#14213D";
const GREEN = "#2E9E5B";
const GRAY = "#6B7280";

export default function AddVisitorScreen() {
  const [visitorName, setVisitorName] = useState("");
  const [phone, setPhone] = useState("");
  const [purpose, setPurpose] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [selectedFlat, setSelectedFlat] = useState("");

  const [allFlats, setAllFlats] = useState<string[]>([]);
  const [flatSearch, setFlatSearch] = useState("");
  const [modalVisible, setModalVisible] = useState(false);

  const [loadingFlats, setLoadingFlats] = useState(true);
  const [sending, setSending] = useState(false);
  const [fetchError, setFetchError] = useState("");

  // Fetch resident flat numbers from Firestore
  const fetchFlats = async () => {
    setLoadingFlats(true);
    setFetchError("");

    try {
      const currentUser = auth.currentUser;

      if (!currentUser) {
        throw new Error("Guard is not logged in. Please log in again.");
      }

      console.log("Logged-in guard UID:", currentUser.uid);

      const membersRef = collection(db, "members");
      const membersSnapshot = await getDocs(membersRef);

      console.log("Members documents received:", membersSnapshot.size);

      const flatSet = new Set<string>();

      membersSnapshot.forEach((memberDoc) => {
        const member = memberDoc.data();

        const flatNumber = member.flatNumber;
        const role = String(member.role || "").toLowerCase().trim();

        console.log("Member:", memberDoc.id, "Flat:", flatNumber, "Role:", role);

        // Include residents even if their role field is missing.
        if (
          flatNumber !== undefined &&
          flatNumber !== null &&
          String(flatNumber).trim() !== "" &&
          role !== "guard" &&
          role !== "admin"
        ) {
          flatSet.add(String(flatNumber).trim());
        }
      });

      const flats = Array.from(flatSet).sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true })
      );

      console.log("Final flat list:", flats);

      setAllFlats(flats);

      if (flats.length === 0) {
        setFetchError(
          `Read ${membersSnapshot.size} member documents, but none contained a resident flatNumber.`
        );
      }
    } catch (error: any) {
      console.log("FETCH FLATS ERROR:", error);
      setAllFlats([]);
      setFetchError(
        error?.message || "Unable to fetch resident flat numbers."
      );
    } finally {
      setLoadingFlats(false);
    }
  };

  // Wait until Firebase has restored the guard's login session.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        console.log("Firebase user restored:", user.uid);
        await fetchFlats();
      } else {
        setAllFlats([]);
        setLoadingFlats(false);
        setFetchError("No guard is logged in. Please log in again.");
      }
    });

    return unsubscribe;
  }, []);

  const filteredFlats = allFlats.filter((flatNumber) =>
    flatNumber.toLowerCase().includes(flatSearch.trim().toLowerCase())
  );

  const handleSendRequest = async () => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      Alert.alert("Login Required", "Please log in again as a guard.");
      return;
    }

    if (
      !visitorName.trim() ||
      !phone.trim() ||
      !purpose.trim() ||
      !selectedFlat.trim()
    ) {
      Alert.alert("Missing Details", "Please fill in all required fields.");
      return;
    }

    if (!/^[0-9+\-\s]{10,15}$/.test(phone.trim())) {
      Alert.alert("Invalid Phone Number", "Please enter a valid phone number.");
      return;
    }

    setSending(true);

    try {
      // Find resident accounts belonging to the selected flat.
      const residentQuery = query(
        collection(db, "members"),
        where("flatNumber", "==", selectedFlat.trim())
      );

      const residentSnapshot = await getDocs(residentQuery);

      const residents = residentSnapshot.docs.filter((residentDoc) => {
        const role = String(
          residentDoc.data().role || ""
        ).toLowerCase().trim();

        return role !== "guard" && role !== "admin";
      });

      if (residents.length === 0) {
        Alert.alert(
          "Resident Not Found",
          `No resident account was found for flat ${selectedFlat}.`
        );
        return;
      }

      // Create a separate request for each resident in the flat.
      const requestPromises = residents.map((residentDoc) =>
        addDoc(collection(db, "visitorRequests"), {
          visitorName: visitorName.trim(),
          phoneNumber: phone.trim(),
          purpose: purpose.trim(),
          vehicleNumber: vehicle.trim() || null,
          flatNumber: selectedFlat.trim(),
          memberId: residentDoc.id,
          createdByUid: currentUser.uid,
          requestedAt: new Date().toLocaleString(),
          createdAt: serverTimestamp(),
          status: "pending",
        })
      );

      await Promise.all(requestPromises);

      Alert.alert(
        "Request Sent",
        `Visitor request sent successfully to flat ${selectedFlat}.`
      );

      setVisitorName("");
      setPhone("");
      setPurpose("");
      setVehicle("");
      setSelectedFlat("");
    } catch (error: any) {
      console.log("SEND VISITOR REQUEST ERROR:", error);

      Alert.alert(
        "Unable to Send Request",
        `${error?.code || "Error"}: ${
          error?.message || "Please try again."
        }`
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={["#FFFFFF", "#F3F8F4"]}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <Ionicons name="person-add-outline" size={34} color={NAVY} />
          </View>

          <Text style={styles.title}>Add Visitor</Text>
          <Text style={styles.subtitle}>
            Enter visitor details and notify the resident
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Visitor Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter visitor name"
            value={visitorName}
            onChangeText={setVisitorName}
          />

          <Text style={styles.label}>Phone Number *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter phone number"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />

          <Text style={styles.label}>Purpose of Visit *</Text>
          <TextInput
            style={styles.input}
            placeholder="Guest / Delivery / Friend"
            value={purpose}
            onChangeText={setPurpose}
          />

          <Text style={styles.label}>Vehicle Number</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter vehicle number (optional)"
            value={vehicle}
            onChangeText={setVehicle}
          />

          <Text style={styles.label}>Flat Number *</Text>

          <TouchableOpacity
            style={styles.input}
            onPress={() => {
              setFlatSearch("");
              setModalVisible(true);
            }}
          >
            <View style={styles.flatSelector}>
              <Text style={{ color: selectedFlat ? "#222" : "#999" }}>
                {selectedFlat || "Select resident flat"}
              </Text>
              <Ionicons name="chevron-down" size={20} color={GRAY} />
            </View>
          </TouchableOpacity>

          {loadingFlats && (
            <View style={styles.statusRow}>
              <ActivityIndicator color={GREEN} />
              <Text style={styles.statusText}>Loading flats...</Text>
            </View>
          )}

          {!!fetchError && !loadingFlats && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{fetchError}</Text>
              <TouchableOpacity
                style={styles.refreshButton}
                onPress={fetchFlats}
              >
                <Ionicons name="refresh" size={16} color="#fff" />
                <Text style={styles.refreshText}>Retry fetching flats</Text>
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.submitButton,
              sending && { opacity: 0.7 },
            ]}
            onPress={handleSendRequest}
            disabled={sending}
          >
            {sending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="send" size={18} color="#fff" />
                <Text style={styles.submitText}>Send Visitor Request</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Flat Number</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={26} color={NAVY} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.searchInput}
              placeholder="Search flat number..."
              value={flatSearch}
              onChangeText={setFlatSearch}
            />

            {loadingFlats ? (
              <ActivityIndicator
                size="large"
                color={GREEN}
                style={{ margin: 25 }}
              />
            ) : allFlats.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.noResultText}>
                  No flats could be loaded.
                </Text>
                <Text style={styles.errorText}>{fetchError}</Text>
                <TouchableOpacity
                  style={styles.refreshButton}
                  onPress={fetchFlats}
                >
                  <Text style={styles.refreshText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : filteredFlats.length === 0 ? (
              <Text style={styles.noResultText}>
                No matching flats. Try another search.
              </Text>
            ) : (
              <FlatList
                data={filteredFlats}
                keyExtractor={(item) => item}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.flatItem}
                    onPress={() => {
                      setSelectedFlat(item);
                      setModalVisible(false);
                      setFlatSearch("");
                    }}
                  >
                    <Ionicons name="home-outline" size={19} color={NAVY} />
                    <Text style={styles.flatItemText}>{item}</Text>
                  </TouchableOpacity>
                )}
              />
            )}

            <TouchableOpacity
              style={styles.modalRefresh}
              onPress={fetchFlats}
              disabled={loadingFlats}
            >
              <Ionicons name="refresh" size={17} color={GREEN} />
              <Text style={styles.modalRefreshText}>Refresh flat list</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 35,
  },
  header: {
    alignItems: "center",
    marginTop: 28,
    marginBottom: 24,
  },
  iconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#EAF2FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    color: NAVY,
  },
  subtitle: {
    color: GRAY,
    marginTop: 6,
    textAlign: "center",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 20,
    elevation: 4,
  },
  label: {
    fontWeight: "600",
    color: NAVY,
    marginTop: 13,
    marginBottom: 8,
  },
  input: {
    minHeight: 49,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 13,
    backgroundColor: "#FAFAFA",
    color: "#222",
  },
  flatSelector: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    gap: 9,
  },
  statusText: {
    color: GRAY,
  },
  errorContainer: {
    backgroundColor: "#FFF2F2",
    padding: 12,
    borderRadius: 10,
    marginTop: 12,
  },
  errorText: {
    color: "#B42318",
    fontSize: 12,
    marginTop: 5,
  },
  refreshButton: {
    backgroundColor: NAVY,
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  refreshText: {
    color: "#fff",
    fontWeight: "600",
  },
  submitButton: {
    marginTop: 28,
    backgroundColor: GREEN,
    borderRadius: 11,
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 9,
  },
  submitText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    maxHeight: "78%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: NAVY,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 11,
    padding: 13,
    backgroundColor: "#FAFAFA",
    marginBottom: 10,
  },
  flatItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    gap: 12,
  },
  flatItemText: {
    color: NAVY,
    fontSize: 16,
    fontWeight: "500",
  },
  noResultText: {
    textAlign: "center",
    color: GRAY,
    padding: 20,
  },
  emptyContainer: {
    alignItems: "center",
    paddingBottom: 15,
  },
  modalRefresh: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: "#eee",
  },
  modalRefreshText: {
    color: GREEN,
    fontWeight: "700",
  },
});
