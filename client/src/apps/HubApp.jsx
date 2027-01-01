import React, { useState } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import HubManagerDashboard from './hub/HubManagerDashboard';
import HubLoginScreen from './hub/HubLoginScreen';
import HubOnboarding from './hub/HubOnboarding';
import SignupScreen from '../components/Auth/SignupScreen';
import HubWelcome from './hub/HubWelcome';
import { ProtectedRoute, PublicRoute } from '../components/Auth/RouteGuards';
import HubScan from './hub/HubScan';
import HubDispatch from './hub/HubDispatch';
import HubIncoming from './hub/HubIncoming';
import HubWallet from './hub/HubWallet';
import HubManifests from './hub/HubManifests';
import HubInventory from './hub/HubInventory';
import HubRecords from './hub/HubRecords';
import HubHome from './hub/HubHome';
import HubAccount from './hub/HubAccount';
import HubBookOrder from './hub/HubBookOrder';

export default function HubApp() {
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('zypergo_token'));
  const navigate = useNavigate();

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
    const target = window.location.pathname.startsWith('/hub') ? '/hub/dashboard' : '/dashboard';
    navigate(target, { replace: true });
  };

  const handleClearAuth = () => {
    localStorage.removeItem('zypergo_token');
    localStorage.removeItem('zypergo_user');
    setIsAuthenticated(false);
    const loginPath = window.location.pathname.startsWith('/hub') ? '/hub/login' : '/login';
    navigate(loginPath, { replace: true });
    window.location.replace(loginPath);
  };

  const renderDashboard = () => (
    <ProtectedRoute requiredRole="HubManager">
      <HubManagerDashboard onLogout={handleClearAuth} />
    </ProtectedRoute>
  );

  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={
        <PublicRoute requiredRole="HubManager">
          <HubLoginScreen onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/hub" element={
        <PublicRoute requiredRole="HubManager">
          <HubLoginScreen onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/hub/welcome" element={
        <PublicRoute requiredRole="HubManager">
          <HubWelcome />
        </PublicRoute>
      } />
      
      <Route path="/login" element={
        <PublicRoute requiredRole="HubManager">
          <HubLoginScreen onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/hub/login" element={
        <PublicRoute requiredRole="HubManager">
          <HubLoginScreen onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/hub-login" element={
        <PublicRoute requiredRole="HubManager">
          <HubLoginScreen onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/hublogin" element={
        <PublicRoute requiredRole="HubManager">
          <HubLoginScreen onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />

      {/* Hub Signup / Onboarding Routes */}
      <Route path="/hub/signup" element={
        <PublicRoute requiredRole="HubManager">
          <HubOnboarding />
        </PublicRoute>
      } />
      <Route path="/hub-signup" element={
        <PublicRoute requiredRole="HubManager">
          <HubOnboarding />
        </PublicRoute>
      } />
      <Route path="/hubsignup" element={
        <PublicRoute requiredRole="HubManager">
          <HubOnboarding />
        </PublicRoute>
      } />
      <Route path="/signup" element={
        <PublicRoute requiredRole="HubManager">
          <HubOnboarding />
        </PublicRoute>
      } />

      {/* Protected Routes */}
      <Route path="/dashboard" element={renderDashboard()}>
        <Route index element={<HubHome />} />
        <Route path="book" element={<HubBookOrder />} />
        <Route path="scan" element={<HubScan />} />
        <Route path="dispatch" element={<HubDispatch />} />
        <Route path="incoming" element={<HubIncoming />} />
        <Route path="wallet" element={<HubWallet />} />
        <Route path="manifests" element={<HubManifests />} />
        <Route path="inventory" element={<HubInventory />} />
        <Route path="records" element={<HubRecords />} />
        <Route path="account" element={<HubAccount />} />
      </Route>

      <Route path="/hub/dashboard" element={renderDashboard()}>
        <Route index element={<HubHome />} />
        <Route path="book" element={<HubBookOrder />} />
        <Route path="scan" element={<HubScan />} />
        <Route path="dispatch" element={<HubDispatch />} />
        <Route path="incoming" element={<HubIncoming />} />
        <Route path="wallet" element={<HubWallet />} />
        <Route path="manifests" element={<HubManifests />} />
        <Route path="inventory" element={<HubInventory />} />
        <Route path="records" element={<HubRecords />} />
        <Route path="account" element={<HubAccount />} />
      </Route>
      
      {/* Wildcard */}
      <Route path="*" element={<Navigate to={isAuthenticated ? (window.location.pathname.startsWith('/hub') ? "/hub/dashboard" : "/dashboard") : (window.location.pathname.startsWith('/hub') ? "/hub/login" : "/login")} replace />} />
    </Routes>
  );
}
