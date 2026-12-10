import { useEffect, useState } from "react";
import WhyGraphLanding from "./pages/WhyGraphLanding";
import Dashboard from "./app/pages/Dashboard";
import "./whygraph.css";
import "./App.css";

export default function App() {
  const [showDashboard, setShowDashboard] = useState(window.location.hash === "#app");
  useEffect(() => {
    const handleNavigation = () => setShowDashboard(window.location.hash === "#app");
    window.addEventListener("hashchange", handleNavigation);
    return () => window.removeEventListener("hashchange", handleNavigation);
  }, []);

  return showDashboard ? <Dashboard /> : <WhyGraphLanding />;
}


