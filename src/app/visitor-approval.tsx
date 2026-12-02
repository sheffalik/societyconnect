
import React, { useEffect, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
} from "firebase/firestore";

import { auth } from "../firebase/auth";
import { db } from "../firebase/firestore";

const NAVY = "#14213D";
const GREEN = "#2E9E5B";
const RED = "#D93B3B";
const GRAY = "#6B7280";

type VisitorRequest = {
  id: string;
  visitorName: string;
  phoneNumber: string;
  purpose: string;
  vehicleNumber?: string | null;
  flatNumber: string;
  requestedAt: string;
  status: string;
};

export default function VisitorApprovalScreen() {
  const [requests, setRequests] = useState<VisitorRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");

  useEffect(() => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      setLoading(false);
      Alert.alert("Login Required", "Please login again.");
      return;
    }

    const requestsQuery = query(
      collection(db, "visitorRequests"),
      where("memberId", "==", currentUser.uid),
      where("status", "==", "pending")
    );

    const unsubscribe = onSnapshot(
      requestsQuery,
      (snapshot) => {
        const data: VisitorRequest[] = snapshot.docs.map((item) => ({
          id: item.id,
          visitorName: item.data().visitorName || "",
          phoneNumber: item.data().phoneNumber || "",
          purpose: item.data().purpose || "",
          vehicleNumber: item.data().vehicleNumber || null,
          flatNumber: item.data().flatNumber || "",
          requestedAt: item.data().requestedAt || "",
          status: item.data().status || "pending",
        }));

        setRequests(data);
        setLoading(false);
      },
      (error) => {
        console.log("VISITOR LISTENER ERROR:", error);
        setLoading(false);
        Alert.alert(
          "Unable to Load Requests",
          error.message
        );
      }
    );

    return unsubscribe;
  }, []);

  const updateRequest = async (
    requestId: string,
    status: "approved" | "declined"
  ) => {
    setUpdatingId(requestId);

    try {
      await updateDoc(
        doc(db, "visitorRequests", requestId),
        { status }
      );

      Alert.alert(
        status === "approved" ? "Visitor Approved" : "Request Declined",
        status === "approved"
          ? "The visitor has been approved."
          : "The visitor request has been declined."
      );
    } catch (error: any) {
      console.log("VISITOR UPDATE ERROR:", error);

      Alert.alert(
        "Update Failed",
        error.message || "Could not update visitor status."
      );
    } finally {
      setUpdatingId("");
    }
  };

  const renderRequest = ({ item }: { item: VisitorRequest }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.visitorIcon}>
          <Ionicons name="person-outline" size={25} color={NAVY} />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.visitorName}>{item.visitorName}</Text>
          <Text style={styles.flatText}>
            Flat {item.flatNumber}
          </Text>
        </View>

        <View style={styles.pendingBadge}>
          <Text style={styles.pendingText}>Pending</Text>
        </View>
      </View>

      <View style={styles.detailRow}>
        <Ionicons name="call-outline" size={18} color={GRAY} />
        <Text style={styles.detailText}>{item.phoneNumber}</Text>
      </View>

      <View style={styles.detailRow}>
        <Ionicons name="information-circle-outline" size={18} color={GRAY} />
        <Text style={styles.detailText}>Purpose: {item.purpose}</Text>
      </View>

      {item.vehicleNumber ? (
        <View style={styles.detailRow}>
          <Ionicons name="car-outline" size={18} color={GRAY} />
          <Text style={styles.detailText}>
            Vehicle: {item.vehicleNumber}
          </Text>
        </View>
      ) : null}

      <View style={styles.detailRow}>
        <Ionicons name="time-outline" size={18} color={GRAY} />
        <Text style={styles.detailText}>{item.requestedAt}</Text>
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={styles.approveButton}
          disabled={updatingId === item.id}
          onPress={() => updateRequest(item.id, "approved")}
        >
          {updatingId === item.id ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={18} color="#fff" />
              <Text style={styles.buttonText}>Approve</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.declineButton}
          disabled={updatingId === item.id}
          onPress={() => updateRequest(item.id, "declined")}
        >
          <Ionicons name="close-circle" size={18} color="#fff" />
          <Text style={styles.buttonText}>Decline</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Visitor Approval</Text>
        <Text style={styles.subtitle}>
          Review and manage your visitor requests
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color={GREEN}
          style={{ marginTop: 40 }}
        />
      ) : requests.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="people-outline" size={55} color="#AAB2BD" />
          <Text style={styles.emptyTitle}>No Pending Visitors</Text>
          <Text style={styles.emptySubtitle}>
            New visitor requests will appear here.
          </Text>
        </View>
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => item.id}
          renderItem={renderRequest}
          contentContainerStyle={{ padding: 20, paddingBottom: 30 }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FA",
  },
  header: {
    padding: 22,
    backgroundColor: "#fff",
  },
  title: {
    fontSize: 25,
    fontWeight: "700",
    color: NAVY,
  },
  subtitle: {
    color: GRAY,
    marginTop: 5,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 17,
    marginBottom: 16,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 15,
  },
  visitorIcon: {
    height: 48,
    width: 48,
    borderRadius: 24,
    backgroundColor: "#EAF2FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  visitorName: {
    fontSize: 17,
    fontWeight: "700",
    color: NAVY,
  },
  flatText: {
    color: GRAY,
    marginTop: 3,
  },
  pendingBadge: {
    backgroundColor: "#FFF3D6",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  pendingText: {
    color: "#A66A00",
    fontSize: 11,
    fontWeight: "700",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 11,
  },
  detailText: {
    marginLeft: 10,
    color: "#374151",
    fontSize: 14,
    flex: 1,
  },
  buttonRow: {
    flexDirection: "row",
    marginTop: 12,
    gap: 10,
  },
  approveButton: {
    flex: 1,
    backgroundColor: GREEN,
    borderRadius: 10,
    padding: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  declineButton: {
    flex: 1,
    backgroundColor: RED,
    borderRadius: 10,
    padding: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  buttonText: {
    color: "#fff",
    fontWeight: "700",
    marginLeft: 6,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 25,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: NAVY,
    marginTop: 15,
  },
  emptySubtitle: {
    color: GRAY,
    marginTop: 7,
    textAlign: "center",
  },
});
