import { useEffect, useState } from "react";
import { SignIn, SignUp, useAuth } from "@clerk/react";
import WhyGraphLanding from "./pages/WhyGraphLanding";
import Dashboard from "./app/pages/Dashboard";
import "./whygraph.css";
import "./App.css";

export default function App() {
  const { isLoaded, isSignedIn } = useAuth();
  const [route, setRoute] = useState(window.location.pathname);
  const [hash, setHash] = useState(window.location.hash);

  useEffect(() => {
    const syncRoute = () => {
      setRoute(window.location.pathname);
      setHash(window.location.hash);
    };
    window.addEventListener("popstate", syncRoute);
    window.addEventListener("hashchange", syncRoute);
    return () => {
      window.removeEventListener("popstate", syncRoute);
      window.removeEventListener("hashchange", syncRoute);
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    if (hash === "#app" && !isSignedIn) {
      window.history.replaceState({}, "", "/sign-in");
      setRoute("/sign-in");
      setHash("");
    } else if (route === "/sign-in" && isSignedIn) {
      window.history.replaceState({}, "", "/#app");
      setRoute("/");
      setHash("#app");
    }
  }, [isLoaded, isSignedIn, route, hash]);

  if (!isLoaded) return <div className="wg-auth-loading">Loading your secure WhyGraph workspace…</div>;

  if (route === "/sign-in") {
    return (
      <div className="wg-auth-page">
        <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" forceRedirectUrl="/#app" />
      </div>
    );
  }

  if (route === "/sign-up") {
    return (
      <div className="wg-auth-page">
        <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" forceRedirectUrl="/#app" />
      </div>
    );
  }

  return hash === "#app" && isSignedIn
    ? <Dashboard />
    : <WhyGraphLanding />;
}
