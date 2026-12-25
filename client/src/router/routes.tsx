import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Loading } from "@/components/customs/loading";
import { LayoutWrapper } from "./layoutWrapper";

import { ProtectedRoute } from "@/router/protectedRoute";

// Each page is downloaded when it is first visited
const Invitation = lazy(() => import("@/pages/Invitation").then((module) => ({ default: module.Invitation })));
const Account = lazy(() => import("@/pages/Account").then((module) => ({ default: module.Account })));
const Home = lazy(() => import("@/pages/Home").then((module) => ({ default: module.Home })));
const DateIdeas = lazy(() => import("@/pages/DateIdeas").then((module) => ({ default: module.DateIdeas })));
const Souvenirs = lazy(() => import("@/pages/Souvenirs").then((module) => ({ default: module.Souvenirs })));
const Index = lazy(() => import("@/pages/Admin").then((module) => ({ default: module.Index })));
const Logs = lazy(() => import("@/pages/Admin/components/logs").then((module) => ({ default: module.Logs })));
const Users = lazy(() => import("@/pages/Admin/components/users").then((module) => ({ default: module.Users })));
const Dashboard = lazy(() => import("@/pages/Admin/components/dashboard").then((module) => ({ default: module.Dashboard })));
const Login = lazy(() => import("@/pages/Authentication/login").then((module) => ({ default: module.Login })));
const Register = lazy(() => import("@/pages/Authentication/register").then((module) => ({ default: module.Register })));
const Config = lazy(() => import("@/pages/Admin/components/config").then((module) => ({ default: module.Config })));
const RegisterGoogleForm = lazy(() => import("@/pages/Authentication/registerGoogleForm").then((module) => ({ default: module.RegisterGoogleForm })));

export const Router = () => {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<LayoutWrapper withLayout={false} />}>
          {/* Open to everyone: the guest may not have an account yet */}
          <Route path="/invite/:code" element={<Invitation />} />

          <Route
            path="/login"
            element={
              <ProtectedRoute authRequired={false}>
                <Login />
              </ProtectedRoute>
            }
          />
          <Route
            path="/register"
            element={
              <ProtectedRoute authRequired={false}>
                <Register />
              </ProtectedRoute>
            }
          />

          <Route
            path="/register/google"
            element={
              <ProtectedRoute authRequired={false}>
                <RegisterGoogleForm />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute authRequired={true} role="admin">
                <Index />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="users" element={<Users />} />
            <Route path="logs" element={<Logs />} />
            <Route path="settings" element={<Config />} />
          </Route>
        </Route>

        <Route element={<LayoutWrapper />}>
          <Route
            path="/"
            element={
              <ProtectedRoute authRequired={true}>
                <Home />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account"
            element={
              <ProtectedRoute authRequired={true}>
                <Account />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dates"
            element={
              <ProtectedRoute authRequired={true}>
                <DateIdeas />
              </ProtectedRoute>
            }
          />
          <Route
            path="/souvenirs"
            element={
              <ProtectedRoute authRequired={true}>
                <Souvenirs />
              </ProtectedRoute>
            }
          />
        </Route>
      </Routes>
    </Suspense>
  );
};
