import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ShopApp } from "@/components/shop/app";
import { AuthProvider } from "@/lib/auth/provider";
import "./styles.css";

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <AuthProvider>
        <ShopApp />
      </AuthProvider>
    </StrictMode>,
  );
}
