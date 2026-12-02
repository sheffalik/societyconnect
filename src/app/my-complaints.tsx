
import React, { useEffect, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";

import { auth } from "../firebase/auth";
import { db } from "../firebase/firestore";

// Theme Colors
const NAVY = "#14213D";
const GREEN = "#2E9E5B";
const ORANGE = "#F59E0B";
const BLUE = "#2563EB";
const RED = "#DC2626";

type Complaint = {
  id: string;
  complaintId?: string;
  category?: string;
  description?: string;
  status?: string;
  createdAt?: any;
};

export default function MyComplaintsScreen() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [selected, setSelected] = useState("All");
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let unsubscribeComplaints: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      // Stop the previous listener if the user changes.
      unsubscribeComplaints?.();
      unsubscribeComplaints = undefined;

      if (!user) {
        setComplaints([]);
        setLoading(false);
        router.replace("/login");
        return;
      }

      console.log("Logged-in UID:", user.uid);

      setLoading(true);
      setErrorMessage("");

      const complaintsQuery = query(
        collection(db, "complaints"),
        where("memberId", "==", user.uid),
        orderBy("createdAt", "desc")
      );

      unsubscribeComplaints = onSnapshot(
        complaintsQuery,
        (snapshot) => {
          const data = snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data(),
          })) as Complaint[];

          console.log("Complaints fetched:", data.length);

          setComplaints(data);
          setErrorMessage("");
          setLoading(false);
          setRefreshing(false);
        },
        (error) => {
          console.log(
            "COMPLAINT FETCH ERROR:",
            error.code,
            error.message
          );

          setErrorMessage(error.message);
          setLoading(false);
          setRefreshing(false);
        }
      );
    });

    return () => {
      unsubscribeAuth();
      unsubscribeComplaints?.();
    };
  }, []);

  const filteredComplaints =
    selected === "All"
      ? complaints
      : complaints.filter(
          (item) => item.status === selected
        );

  const onRefresh = () => {
    // onSnapshot automatically keeps the data updated.
    // This simply shows the refresh indicator briefly.
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
    }, 700);
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case "Pending":
        return ORANGE;
      case "In Progress":
        return BLUE;
      case "Resolved":
        return GREEN;
      default:
        return RED;
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/dashboard");
    }
  };

  const renderComplaint = ({ item }: { item: Complaint }) => (
    <TouchableOpacity
      activeOpacity={0.85}
      style={styles.card}
      onPress={() =>
        router.push({
          pathname: "/complaint-details",
          params: { id: item.id },
        })
      }
    >
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>
            {item.category || "General Complaint"}
          </Text>

          <Text style={styles.cardId}>
            {item.complaintId || item.id}
          </Text>
        </View>

        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(item.status) },
          ]}
        >
          <Text style={styles.statusText}>
            {item.status || "Unknown"}
          </Text>
        </View>
      </View>

      <Text numberOfLines={2} style={styles.description}>
        {item.description || "No description available"}
      </Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={["#FFFFFF", "#F5F9F6"]}
        style={StyleSheet.absoluteFill}
      />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack}>
          <Ionicons
            name="chevron-back"
            size={24}
            color={NAVY}
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>My Complaints</Text>

        <View style={{ width: 24 }} />
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabContainer}>
        {["All", "Pending", "In Progress", "Resolved"].map(
          (item) => (
            <TouchableOpacity
              key={item}
              onPress={() => setSelected(item)}
              style={[
                styles.tab,
                selected === item && styles.activeTab,
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  selected === item && styles.activeTabText,
                ]}
              >
                {item}
              </Text>
            </TouchableOpacity>
          )
        )}
      </View>

      {/* Loading */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={GREEN} />
          <Text style={styles.emptySubtitle}>
            Loading complaints...
          </Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerContainer}>
          <Ionicons
            name="alert-circle-outline"
            size={55}
            color={RED}
          />
          <Text style={styles.emptyTitle}>
            Unable to Load Complaints
          </Text>
          <Text style={styles.errorText}>
            {errorMessage}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredComplaints}
          keyExtractor={(item) => item.id}
          renderItem={renderComplaint}
          contentContainerStyle={
            filteredComplaints.length === 0
              ? styles.emptyList
              : styles.listContent
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[GREEN]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons
                name="document-text-outline"
                size={70}
                color="#C7CBD4"
              />

              <Text style={styles.emptyTitle}>
                No Complaints Found
              </Text>

              <Text style={styles.emptySubtitle}>
                Raise your first complaint.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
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

  tabContainer: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    marginBottom: 15,
    paddingHorizontal: 5,
  },

  tab: {
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: "#ECECEC",
  },

  activeTab: {
    backgroundColor: NAVY,
  },

  tabText: {
    color: NAVY,
    fontWeight: "600",
    fontSize: 12,
  },

  activeTabText: {
    color: "#FFFFFF",
  },

  listContent: {
    paddingBottom: 20,
  },

  emptyList: {
    flexGrow: 1,
  },

  card: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 18,
    marginVertical: 8,
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: {
      width: 0,
      height: 3,
    },
    elevation: 3,
  },

  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  cardTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: NAVY,
  },

  cardId: {
    color: "#777777",
    marginTop: 4,
  },

  description: {
    marginTop: 10,
    color: "#555555",
    lineHeight: 22,
  },

  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginLeft: 8,
  },

  statusText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 12,
  },

  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },

  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 25,
    marginTop: 100,
  },

  emptyTitle: {
    marginTop: 18,
    fontSize: 20,
    fontWeight: "700",
    color: NAVY,
    textAlign: "center",
  },

  emptySubtitle: {
    marginTop: 8,
    color: "#777777",
    textAlign: "center",
  },

  errorText: {
    marginTop: 10,
    color: RED,
    textAlign: "center",
    fontSize: 13,
  },
});
