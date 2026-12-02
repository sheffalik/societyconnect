
import { useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { auth } from "../firebase/auth";
import { db } from "../firebase/firestore";

const NAVY = "#14213D";
const GREEN = "#2E9E5B";
const GRAY = "#6B7280";

// Guard IDs are mapped to Firebase Authentication email accounts.
const GUARD_ACCOUNTS: Record<string, string> = {
  GUARD1: "guard1@societyconnect.com",
  GUARD2: "guard2@societyconnect.com",
};

export default function GuardLoginScreen() {
  const [guardId, setGuardId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError("");

    const enteredGuardId = guardId.trim().toUpperCase();

    if (!enteredGuardId || !password.trim()) {
      setError("Please enter Guard ID and Password.");
      return;
    }

    const email = GUARD_ACCOUNTS[enteredGuardId];

    if (!email) {
      setError("Invalid Guard ID.");
      return;
    }

    setLoading(true);

    try {
      // Sign in using Firebase Authentication.
      const credential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      const user = credential.user;

      console.log("Guard Firebase UID:", user.uid);
      console.log("Guard Firebase Email:", user.email);

      // Verify that the matching Firestore member document exists.
      const guardRef = doc(db, "members", user.uid);
      const guardSnapshot = await getDoc(guardRef);

      if (!guardSnapshot.exists()) {
        await signOut(auth);
        setError(
          "Guard profile not found in Firestore. Please contact admin."
        );
        return;
      }

      const guardData = guardSnapshot.data();
      const role = String(guardData.role || "")
        .toLowerCase()
        .trim();

      if (role !== "guard") {
        await signOut(auth);
        setError("This account is not registered as a security guard.");
        return;
      }

      console.log("Guard login successful:", user.uid);

      Alert.alert(
        "Login Successful",
        "Welcome to SocietyConnect Security Portal."
      );

      router.replace("/add-visitor");

    } catch (err: any) {
      console.log("GUARD LOGIN ERROR:", err.code, err.message);

      if (
        err.code === "auth/invalid-credential" ||
        err.code === "auth/wrong-password" ||
        err.code === "auth/user-not-found"
      ) {
        setError("Incorrect Guard ID or Password.");
      } else if (err.code === "auth/too-many-requests") {
        setError("Too many attempts. Please try again later.");
      } else if (err.code === "auth/network-request-failed") {
        setError("Network error. Please check your internet connection.");
      } else {
        setError(err.message || "Login failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={["#FFFFFF", "#F3F8F4"]}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.header}>
        <View style={styles.iconCircle}>
          <Ionicons
            name="shield-checkmark-outline"
            size={35}
            color={NAVY}
          />
        </View>

        <Text style={styles.title}>Security Guard</Text>
        <Text style={styles.subtitle}>Login to continue</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Guard ID</Text>

        <TextInput
          style={styles.input}
          placeholder="Enter Guard ID"
          autoCapitalize="characters"
          value={guardId}
          editable={!loading}
          onChangeText={(text) => {
            setGuardId(text);
            setError("");
          }}
        />

        <Text style={styles.label}>Password</Text>

        <TextInput
          style={styles.input}
          placeholder="Enter Password"
          secureTextEntry
          value={password}
          editable={!loading}
          onChangeText={(text) => {
            setPassword(text);
            setError("");
          }}
        />

        {!!error && (
          <Text style={styles.errorText}>{error}</Text>
        )}

        <TouchableOpacity
          style={[styles.button, loading && { opacity: 0.7 }]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Login</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  header: {
    alignItems: "center",
    marginBottom: 40,
  },
  iconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#EAF2FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: NAVY,
  },
  subtitle: {
    color: GRAY,
    marginTop: 6,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 22,
    elevation: 5,
  },
  label: {
    fontWeight: "600",
    marginBottom: 8,
    color: NAVY,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    padding: 14,
    marginBottom: 18,
    backgroundColor: "#FAFAFA",
  },
  errorText: {
    color: "red",
    textAlign: "center",
    marginBottom: 15,
    fontSize: 13,
    fontWeight: "600",
  },
  button: {
    backgroundColor: GREEN,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 5,
  },
  buttonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
});
