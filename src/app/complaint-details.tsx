
import React, { useEffect, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";

import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase/firestore";

const NAVY = "#14213D";
const GREEN = "#2E9E5B";
const ORANGE = "#F59E0B";
const BLUE = "#2563EB";
const RED = "#D93B3B";

type Complaint = {
  complaintId: string;
  category: string;
  subCategory: string;
  location: string;
  description: string;
  status: string;
  assignedTo: string;
  priority: string;
  photoUrls?: string[];
  timeline?: {
    title: string;
    time: string;
  }[];
};

export default function ComplaintDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [loading, setLoading] = useState(true);
  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadComplaint = async () => {
      if (!id || typeof id !== "string") {
        setError("Complaint ID is missing.");
        setLoading(false);
        return;
      }

      try {
        const ref = doc(db, "complaints", id);
        const snap = await getDoc(ref);

        if (!active) return;

        if (snap.exists()) {
          setComplaint(snap.data() as Complaint);
        } else {
          setError("Complaint not found.");
        }
      } catch (e) {
        console.log("Complaint details error:", e);
        if (active) {
          setError("Unable to load complaint. Please try again.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadComplaint();

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={NAVY} />
        <Text style={styles.loadingText}>Loading complaint...</Text>
      </SafeAreaView>
    );
  }

  if (!complaint) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <Ionicons
          name="alert-circle-outline"
          size={42}
          color={RED}
        />

        <Text style={styles.errorText}>
          {error || "Complaint not found."}
        </Text>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const getStatusColor = () => {
    switch (complaint.status) {
      case "Pending":
        return ORANGE;
      case "In Progress":
        return BLUE;
      case "Resolved":
        return GREEN;
      default:
        return NAVY;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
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

        <Text style={styles.headerTitle}>
          Complaint Details
        </Text>

        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>
          {complaint.category}
        </Text>

        <Text style={styles.id}>
          {complaint.complaintId}
        </Text>

        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor() },
          ]}
        >
          <Text style={styles.statusText}>
            {complaint.status}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Category</Text>
          <Text style={styles.value}>
            {complaint.category}
          </Text>

          <Text style={styles.label}>Sub Category</Text>
          <Text style={styles.value}>
            {complaint.subCategory}
          </Text>

          <Text style={styles.label}>Location</Text>
          <Text style={styles.value}>
            {complaint.location}
          </Text>

          <Text style={styles.label}>Description</Text>
          <Text style={styles.value}>
            {complaint.description}
          </Text>

          <Text style={styles.label}>Assigned To</Text>
          <Text style={styles.value}>
            {complaint.assignedTo || "Not Assigned"}
          </Text>

          <Text style={styles.label}>Priority</Text>
          <Text style={styles.value}>
            {complaint.priority || "Normal"}
          </Text>
        </View>

        {/* Complaint Photos */}
        {complaint.photoUrls &&
          complaint.photoUrls.length > 0 && (
            <View style={styles.photosSection}>
              <Text style={styles.sectionTitle}>
                Attached Photos
              </Text>

              <View style={styles.photosContainer}>
                {complaint.photoUrls.map((photo, index) => (
                  <View
                    key={`${index}-${photo.length}`}
                    style={styles.photoWrapper}
                  >
                    <Image
                      source={{ uri: photo }}
                      style={styles.photo}
                      resizeMode="cover"
                    />
                  </View>
                ))}
              </View>
            </View>
          )}

        {/* Timeline */}
        <Text style={styles.timelineTitle}>
          Timeline
        </Text>

        {complaint.timeline &&
        complaint.timeline.length > 0 ? (
          complaint.timeline.map((item, index) => (
            <View
              key={index}
              style={styles.timelineItem}
            >
              <Ionicons
                name="ellipse"
                size={12}
                color={GREEN}
              />

              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={styles.timelineText}>
                  {item.title}
                </Text>

                <Text style={styles.timelineDate}>
                  {item.time
                    ? new Date(item.time).toLocaleString()
                    : "Time unavailable"}
                </Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.emptyTimeline}>
            No timeline updates yet.
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 20,
  },

  loadingText: {
    marginTop: 12,
    color: NAVY,
  },

  errorText: {
    marginTop: 12,
    color: RED,
    fontSize: 15,
    textAlign: "center",
  },

  backButton: {
    marginTop: 20,
    backgroundColor: NAVY,
    paddingHorizontal: 25,
    paddingVertical: 12,
    borderRadius: 10,
  },

  backButtonText: {
    color: "#fff",
    fontWeight: "700",
  },

  container: {
    flex: 1,
    backgroundColor: "#fff",
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 15,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: NAVY,
  },

  body: {
    padding: 20,
    paddingBottom: 40,
  },

  title: {
    fontSize: 22,
    fontWeight: "700",
    color: NAVY,
  },

  id: {
    marginTop: 5,
    color: "#777",
  },

  statusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 15,
    paddingVertical: 7,
    borderRadius: 20,
    marginTop: 15,
  },

  statusText: {
    color: "#fff",
    fontWeight: "700",
  },

  card: {
    backgroundColor: "#fff",
    marginTop: 20,
    padding: 18,
    borderRadius: 16,
    elevation: 3,
  },

  label: {
    marginTop: 15,
    fontWeight: "700",
    color: NAVY,
  },

  value: {
    marginTop: 5,
    color: "#555",
    lineHeight: 22,
  },

  photosSection: {
    marginTop: 25,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: NAVY,
    marginBottom: 14,
  },

  photosContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },

  photoWrapper: {
    width: 105,
    height: 105,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#E5E7EB",
  },

  photo: {
    width: "100%",
    height: "100%",
  },

  timelineTitle: {
    marginTop: 30,
    fontSize: 18,
    fontWeight: "700",
    color: NAVY,
  },

  timelineItem: {
    flexDirection: "row",
    marginTop: 18,
    alignItems: "flex-start",
  },

  timelineText: {
    fontWeight: "600",
    color: NAVY,
  },

  timelineDate: {
    marginTop: 4,
    color: "#777",
    fontSize: 12,
  },

  emptyTimeline: {
    marginTop: 15,
    color: "#777",
  },
});
