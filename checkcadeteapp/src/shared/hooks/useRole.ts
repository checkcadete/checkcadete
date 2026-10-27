import { Role } from "@/shared/types/auth.types";
import { useAuth } from "./useAuth";

export const useRole = (requiredRole?: Role) => {
    const { user, isAuthenticated } = useAuth();

    const hasRole = (role: Role): boolean => {
        if (!user) return false;
        return user.role === role;
    };

    const isAdmin = user?.role === "ADMIN" || user?.role === "STAFF";
    const isStaff = user?.role === "STAFF";
    const isStudent = user?.role === "STUDENT";

    const hasRequiredRole = requiredRole ? hasRole(requiredRole) : true;

    return {
        role: user?.role ?? null,
        hasRole,
        isAdmin,
        isStaff,
        isStudent,
        hasRequiredRole: isAuthenticated && hasRequiredRole,
    };
};
