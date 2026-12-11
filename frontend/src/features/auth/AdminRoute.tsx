import type { ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { ForbiddenPage } from "./ForbiddenPage";
import { ProtectedRoute } from "./ProtectedRoute";

export function AdminRoute({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();

  return (
    <ProtectedRoute>
      {isAdmin ? <>{children}</> : <ForbiddenPage />}
    </ProtectedRoute>
  );
}
