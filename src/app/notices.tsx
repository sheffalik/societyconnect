
import React, { useEffect, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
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
} from "firebase/firestore";

import { auth } from "../firebase/auth";
import { db } from "../firebase/firestore";

const NAVY = "#14213D";
const GREEN = "#2E9E5B";
const RED = "#DC2626";

type Notice = {
  id: string;
  title: string;
  message: string;
  createdAt?: any;
};

const formatDate = (timestamp: any) => {
  if (!timestamp) return "Date not available";

  try {
    const date = timestamp?.toDate
      ? timestamp.toDate()
      : new Date(timestamp);

    if (isNaN(date.getTime())) return "Date not available";

    return (
      date.toLocaleDateString() +
      " • " +
      date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    );
  } catch {
    return "Date not available";
  }
};

export default function NoticeScreen() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let unsubscribeNotices: (() => void) | undefined;
    let isMounted = true;

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      unsubscribeNotices?.();
      unsubscribeNotices = undefined;

      if (!user) {
        setNotices([]);
        setLoading(false);
        setRefreshing(false);
        router.replace("/login");
        return;
      }

      console.log("Notices logged-in UID:", user.uid);

      setLoading(true);
      setErrorMessage("");

      const noticesQuery = query(
        collection(db, "notices"),
        orderBy("createdAt", "desc")
      );

      unsubscribeNotices = onSnapshot(
        noticesQuery,
        (snapshot) => {
          if (!isMounted) return;

          const data: Notice[] = snapshot.docs.map((document) => {
            const noticeData = document.data();

            return {
              id: document.id,
              title: noticeData.title || "Untitled Notice",
              message: noticeData.message || "",
              createdAt: noticeData.createdAt,
            };
          });

          console.log("Notices fetched:", data.length);

          setNotices(data);
          setErrorMessage("");
          setLoading(false);
          setRefreshing(false);
        },
        (error) => {
          console.log(
            "NOTICES FETCH ERROR:",
            error.code,
            error.message
          );

          if (!isMounted) return;

          setErrorMessage(error.message);
          setLoading(false);
          setRefreshing(false);
        }
      );
    });

    return () => {
      isMounted = false;
      unsubscribeAuth();
      unsubscribeNotices?.();
    };
  }, [refreshKey]);

  const onRefresh = () => {
    setRefreshing(true);
    setErrorMessage("");
    setRefreshKey((previous) => previous + 1);
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/dashboard");
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <LinearGradient
          colors={["#FFFFFF", "#F5F9F6"]}
          style={StyleSheet.absoluteFill}
        />

        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={NAVY} />
          <Text style={styles.loadingText}>Loading notices...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={["#FFFFFF", "#F5F9F6"]}
        style={StyleSheet.absoluteFill}
      />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack}>
          <Ionicons name="chevron-back" size={24} color={NAVY} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Society Notices</Text>

        <View style={{ width: 24 }} />
      </View>

      {/* Notices List */}
      <FlatList
        data={notices}
        keyExtractor={(item) => item.id}
        contentContainerStyle={
          notices.length === 0 ? styles.emptyList : styles.listContent
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[GREEN]}
          />
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.icon}>
              <Ionicons
                name="notifications"
                size={22}
                color="#FFFFFF"
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{item.title}</Text>

              <Text style={styles.desc}>
                {item.message}
              </Text>

              <Text style={styles.date}>
                {formatDate(item.createdAt)}
              </Text>
            </View>
          </View>
        )}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Ionicons
              name={errorMessage ? "alert-circle-outline" : "notifications-off"}
              size={70}
              color={errorMessage ? RED : "#C5CBD5"}
            />

            <Text style={styles.emptyText}>
              {errorMessage
                ? "Unable to Load Notices"
                : "No Notices Available"}
            </Text>

            {errorMessage ? (
              <Text style={styles.errorText}>
                {errorMessage}
              </Text>
            ) : (
              <Text style={styles.subtitle}>
                New society notices will appear here.
              </Text>
            )}
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  loaderContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    marginTop: 12,
    color: NAVY,
    fontSize: 14,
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

  listContent: {
    paddingBottom: 20,
  },

  emptyList: {
    flexGrow: 1,
  },

  card: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    marginHorizontal: 18,
    marginVertical: 8,
    padding: 16,
    borderRadius: 16,
    elevation: 3,
  },

  icon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: NAVY,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },

  title: {
    fontSize: 16,
    fontWeight: "700",
    color: NAVY,
  },

  desc: {
    marginTop: 6,
    color: "#666666",
    lineHeight: 21,
  },

  date: {
    marginTop: 10,
    fontSize: 12,
    color: "#999999",
  },

  empty: {
    flex: 1,
    marginTop: 140,
    paddingHorizontal: 25,
    justifyContent: "center",
    alignItems: "center",
  },

  emptyText: {
    marginTop: 15,
    fontSize: 18,
    fontWeight: "600",
    color: "#777777",
    textAlign: "center",
  },

  subtitle: {
    marginTop: 8,
    color: "#777777",
    textAlign: "center",
  },

  errorText: {
    marginTop: 10,
    fontSize: 12,
    color: RED,
    textAlign: "center",
  },
});
