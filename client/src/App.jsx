import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext.jsx";
import ProtectedRoute from "./components/auth/ProtectedRoute.jsx";
import PublicOnlyRoute from "./components/auth/PublicOnlyRoute.jsx";
import Layout from "./components/layout/Layout.jsx";
import Home from "./pages/Home.jsx";
import Profile from "./pages/Profile.jsx";
import Prescriptions from "./pages/Prescriptions.jsx";
import Appointments from "./pages/Appointments.jsx";
import Hospitals from "./pages/Hospitals.jsx";
import ChatUI from "./pages/ChatUI.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";

function protectedPage(element) {
  return <ProtectedRoute>{element}</ProtectedRoute>;
}

function publicAuthPage(element) {
  return <PublicOnlyRoute>{element}</PublicOnlyRoute>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public landing and authentication pages use a clean, standalone layout. */}
          <Route index element={<Home />} />
          <Route path="login" element={publicAuthPage(<Login />)} />
          <Route path="register" element={publicAuthPage(<Register />)} />

          {/* The application shell is reserved for authenticated workspace pages. */}
          <Route element={<Layout />}>
            <Route path="profile" element={protectedPage(<Profile />)} />
            <Route path="prescriptions" element={protectedPage(<Prescriptions />)} />
            <Route path="hospitals" element={protectedPage(<Hospitals />)} />
            <Route path="appointments" element={protectedPage(<Appointments />)} />
            <Route path="chat" element={protectedPage(<ChatUI />)} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
