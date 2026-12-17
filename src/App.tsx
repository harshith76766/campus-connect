import BrowseGigRequests from "./pages/BrowseGigRequests";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import PostGigRequest from "./pages/PostGigRequest";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import CampusGigs from "./pages/CampusGigs";
import CampusMatch from "./pages/CampusMatch";
import Messages from "./pages/Messages";
import Profile from "./pages/profile";
import Marketplace from "./pages/Marketplace";

import "./App.css";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/post-gig-request" element={<PostGigRequest />} />
        <Route path="/browse-gig-requests" element={<BrowseGigRequests />} />

        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/profile" element={<Profile />} />

        <Route path="/campus-match" element={<CampusMatch />} />
        <Route path="/gigs" element={<CampusGigs />} />
        <Route path="/marketplace" element={<Marketplace />} />
        <Route path="/messages" element={<Messages />} />

        <Route
          path="*"
          element={<h2>404 - Page not found</h2>}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
