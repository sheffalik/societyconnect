
import { useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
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

const ADMIN_ID = "ADMIN1";
const ADMIN_EMAIL = "admin@societyconnect.com";

export default function AdminLoginScreen() {
  const [adminId, setAdminId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError("");

    if (!adminId.trim() || !password.trim()) {
      setError("Please enter Admin ID and Password.");
      return;
    }

    if (adminId.trim().toUpperCase() !== ADMIN_ID) {
      setError("Invalid Admin ID.");
      return;
    }

    try {
      setLoading(true);

      // Sign in using Firebase Authentication
      const userCredential = await signInWithEmailAndPassword(
        auth,
        ADMIN_EMAIL,
        password
      );

      const user = userCredential.user;

      // Check the admin document in Firestore
      const adminRef = doc(db, "members", user.uid);
      const adminSnapshot = await getDoc(adminRef);

      if (!adminSnapshot.exists()) {
        await signOut(auth);
        setError("Admin account not found in Firestore.");
        return;
      }

      const adminData = adminSnapshot.data();

      if (adminData.role !== "admin") {
        await signOut(auth);
        setError("This account does not have admin access.");
        return;
      }

      // Admin verified successfully
      router.replace("/admin-dashboard");

    } catch (err: any) {
      console.log("Admin Login Error:", err);

      if (
        err.code === "auth/invalid-credential" ||
        err.code === "auth/wrong-password" ||
        err.code === "auth/user-not-found"
      ) {
        setError("Incorrect Admin ID or Password.");
      } else if (err.code === "auth/invalid-email") {
        setError("Invalid admin email configuration.");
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
            name="settings-outline"
            size={35}
            color={NAVY}
          />
        </View>

        <Text style={styles.title}>Admin Login</Text>
        <Text style={styles.subtitle}>
          Login to manage your society
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Admin ID</Text>

        <TextInput
          style={styles.input}
          placeholder="Enter Admin ID"
          autoCapitalize="none"
          value={adminId}
          onChangeText={(text) => {
            setAdminId(text);
            setError("");
          }}
        />

        <Text style={styles.label}>Password</Text>

        <TextInput
          style={styles.input}
          placeholder="Enter Password"
          secureTextEntry
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            setError("");
          }}
        />

        {error !== "" && (
          <Text style={styles.errorText}>{error}</Text>
        )}

        <TouchableOpacity
          style={[styles.button, loading && styles.disabledButton]}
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
    fontSize: 14,
    fontWeight: "600",
  },

  button: {
    backgroundColor: GREEN,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 5,
  },

  disabledButton: {
    opacity: 0.7,
  },

  buttonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
});
