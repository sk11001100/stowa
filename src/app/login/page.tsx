import type { Metadata } from "next";
import { LoginScreen } from "@/components/workspace/login";

export const metadata: Metadata = { title: "Sign in" };

export default function Login() {
  return <LoginScreen />;
}
