// LAYOUT COMPONENT - Main application wrapper with navigation and routing
// This component provides the common layout structure for all authenticated pages
// Features: navbar integration, search state management, outlet for nested routes, consistent styling
import Navbar from "./Navbar"; // Navigation bar component with search and menu items
import { useState } from "react"; // React hook for state management
import { Outlet } from "react-router-dom"; // React Router outlet for rendering nested routes

export default function Layout() {
  // SEARCH STATE MANAGEMENT
  // Manages global search query state that can be shared between navbar and pages
  const [searchQuery, setSearchQuery] = useState(""); // Global search query for navbar search functionality

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary">
      <Navbar searchQuery={searchQuery} setSearchQuery={setSearchQuery} />

      <main className="relative isolate overflow-hidden">
        <div className="pointer-events-none absolute inset-0 opacity-80">
          <div className="absolute left-0 top-0 h-72 w-72 rounded-full bg-primary-400/10 blur-3xl" />
          <div className="absolute right-0 top-32 h-80 w-80 rounded-full bg-primary-600/10 blur-3xl" />
        </div>
        <div className="relative z-10">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
