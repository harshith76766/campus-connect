
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  BriefcaseBusiness,
  ShoppingBag,
  MessageCircle,
  UserCircle,
  LogOut,
  ArrowRight,
  GraduationCap,
  Home,
  Settings,
  Search,
  Bell,
  Sparkles,
  BookOpen,
} from "lucide-react";
import { supabase } from "../services/supabase";

type Profile = {
  full_name: string;
  department: string | null;
  semester: number | null;
};

export default function Dashboard() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError) throw authError;

        if (!authData.user) {
          navigate("/login");
          return;
        }

        const { data, error: profileError } = await supabase
          .from("profiles")
          .select("full_name, department, semester")
          .eq("id", authData.user.id)
          .single();

        if (profileError) throw profileError;

        setProfile(data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load your dashboard."
        );
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, [navigate]);

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setError(error.message);
      return;
    }

    navigate("/login");
  }

  const features = [
    {
      title: "Campus Match",
      description:
        "Meet students, find friends and connect with people who share your interests.",
      icon: Users,
      path: "/campus-match",
      color: "purple",
      tag: "CONNECT",
    },
    {
      title: "Campus Gigs",
      description:
        "Discover student services, freelance opportunities and ways to earn.",
      icon: BriefcaseBusiness,
      path: "/gigs",
      color: "blue",
      tag: "EARN",
    },
    {
      title: "Marketplace",
      description:
        "Buy and sell books, electronics and everyday student essentials.",
      icon: ShoppingBag,
      path: "/marketplace",
      color: "orange",
      tag: "TRADE",
    },
    {
      title: "Messages",
      description:
        "Stay in touch and communicate with your campus connections.",
      icon: MessageCircle,
      path: "/messages",
      color: "green",
      tag: "CHAT",
    },
  ];

  if (loading) {
    return (
      <div className="dashboard-loading">
        <GraduationCap size={32} />
        <p>Preparing your campus...</p>
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div className="dashboard-loading">
        <p>{error}</p>
        <button onClick={() => navigate("/login")}>
          Back to login
        </button>
      </div>
    );
  }

  const firstName =
    profile?.full_name?.trim().split(" ")[0] || "Student";

  return (
    <div className="dashboard-layout">
      {/* SIDEBAR */}
      <aside className="dashboard-sidebar">
        <div className="dashboard-brand">
          <div className="brand-icon">
            <GraduationCap size={25} />
          </div>
          <span>Campus Connect</span>
        </div>

        <div className="sidebar-label">MENU</div>

        <nav className="sidebar-nav">
          <button className="sidebar-link active">
            <Home size={19} />
            <span>Dashboard</span>
          </button>

          <button
            className="sidebar-link"
            onClick={() => navigate("/campus-match")}
          >
            <Users size={19} />
            <span>Campus Match</span>
          </button>

          <button
            className="sidebar-link"
            onClick={() => navigate("/gigs")}
          >
            <BriefcaseBusiness size={19} />
            <span>Campus Gigs</span>
          </button>

          <button
            className="sidebar-link"
            onClick={() => navigate("/marketplace")}
          >
            <ShoppingBag size={19} />
            <span>Marketplace</span>
          </button>

          <button
            className="sidebar-link"
            onClick={() => navigate("/messages")}
          >
            <MessageCircle size={19} />
            <span>Messages</span>
          </button>
        </nav>

        <div className="sidebar-label sidebar-bottom-label">
          ACCOUNT
        </div>

        <nav className="sidebar-nav">
          <button
            className="sidebar-link"
            onClick={() => navigate("/profile")}
          >
            <UserCircle size={19} />
            <span>My Profile</span>
          </button>

          <button
            className="sidebar-link"
            onClick={() => navigate("/profile")}
          >
            <Settings size={19} />
            <span>Settings</span>
          </button>
        </nav>

        <div className="sidebar-user">
          <div className="sidebar-avatar">
            {firstName.charAt(0).toUpperCase()}
          </div>

          <div className="sidebar-user-info">
            <strong>{profile?.full_name || "Student"}</strong>
            <span>{profile?.department || "Campus member"}</span>
          </div>

          <button
            className="sidebar-logout"
            onClick={handleLogout}
            title="Logout"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <span className="topbar-label">STUDENT COMMUNITY</span>
            <h2>Your Dashboard</h2>
          </div>

          <div className="topbar-actions">
            <button
              className="topbar-icon"
              onClick={() => navigate("/campus-match")}
              title="Discover students"
            >
              <Search size={19} />
            </button>

            <button
              className="topbar-icon"
              title="Notifications"
              onClick={() =>
                setError("Notifications are not available yet.")
              }
            >
              <Bell size={19} />
            </button>

            <button
              className="topbar-profile"
              onClick={() => navigate("/profile")}
            >
              <UserCircle size={21} />
              <span>My Profile</span>
            </button>
          </div>
        </header>

        {/* WELCOME SECTION */}
        <section className="dashboard-hero">
          <div className="hero-content">
            <span className="hero-eyebrow">
              <Sparkles size={15} />
              YOUR CAMPUS. YOUR COMMUNITY.
            </span>

            <h1>
              Hey, {firstName}!
              <br />
              <span>Ready to explore?</span>
            </h1>

            <p>
              Your university life is more than just lectures.
              Meet people, discover opportunities and make
              something meaningful happen.
            </p>

            {profile?.department && (
              <div className="hero-student-info">
                <GraduationCap size={17} />
                {profile.department}
                {profile.semester
                  ? ` · Semester ${profile.semester}`
                  : ""}
              </div>
            )}

            <button
              className="hero-button"
              onClick={() => navigate("/campus-match")}
            >
              Explore your campus
              <ArrowRight size={18} />
            </button>
          </div>

          <div className="hero-decoration">
            <div className="hero-circle hero-circle-one" />
            <div className="hero-circle hero-circle-two" />
            <div className="hero-illustration">
              <GraduationCap size={100} strokeWidth={1.2} />
              <Sparkles className="hero-sparkle" size={30} />
            </div>
            <span className="hero-decoration-text">
              CONNECT · CREATE · GROW
            </span>
          </div>
        </section>

        {/* QUICK ACTIONS */}
        <section className="dashboard-quick-section">
          <div className="dashboard-heading">
            <div>
              <span className="section-kicker">GET STARTED</span>
              <h2>Quick actions</h2>
            </div>
          </div>

          <div className="quick-actions-grid">
            <button
              className="quick-action-card"
              onClick={() => navigate("/campus-match")}
            >
              <div className="quick-action-icon purple">
                <Users size={21} />
              </div>
              <span>Find students</span>
              <ArrowRight size={16} />
            </button>

            <button
              className="quick-action-card"
              onClick={() => navigate("/gigs")}
            >
              <div className="quick-action-icon blue">
                <BriefcaseBusiness size={21} />
              </div>
              <span>Explore gigs</span>
              <ArrowRight size={16} />
            </button>

            <button
              className="quick-action-card"
              onClick={() => navigate("/marketplace")}
            >
              <div className="quick-action-icon orange">
                <ShoppingBag size={21} />
              </div>
              <span>Visit marketplace</span>
              <ArrowRight size={16} />
            </button>

            <button
              className="quick-action-card"
              onClick={() => navigate("/profile")}
            >
              <div className="quick-action-icon green">
                <UserCircle size={21} />
              </div>
              <span>Update profile</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </section>

        {/* FEATURES */}
        <section className="dashboard-feature-section">
          <div className="dashboard-heading">
            <div>
              <span className="section-kicker">DISCOVER</span>
              <h2>Explore Campus Connect</h2>
              <p>
                Everything your campus community needs in one place.
              </p>
            </div>

            <span className="feature-count">04 FEATURES</span>
          </div>

          <div className="dashboard-feature-grid">
            {features.map((feature) => {
              const Icon = feature.icon;

              return (
                <button
                  key={feature.title}
                  className="dashboard-feature-card"
                  onClick={() => navigate(feature.path)}
                >
                  <div className="feature-card-top">
                    <div
                      className={`dashboard-feature-icon ${feature.color}`}
                    >
                      <Icon size={26} />
                    </div>

                    <span className="feature-tag">
                      {feature.tag}
                    </span>
                  </div>

                  <h3>{feature.title}</h3>

                  <p>{feature.description}</p>

                  <span className="dashboard-feature-link">
                    Explore feature
                    <ArrowRight size={17} />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* BOTTOM BANNER */}
        <section className="dashboard-bottom-banner">
          <div className="bottom-banner-icon">
            <BookOpen size={25} />
          </div>

          <div>
            <h3>Make your campus experience count.</h3>
            <p>
              Learn something new, meet someone interesting
              and make the most of your university journey.
            </p>
          </div>

          <button onClick={() => navigate("/profile")}>
            My profile <ArrowRight size={17} />
          </button>
        </section>

        {error && (
          <p className="dashboard-error">{error}</p>
        )}

        <footer className="dashboard-footer">
          <span>© 2026 Campus Connect</span>
          <span>Built for students, by students.</span>
        </footer>
      </main>
    </div>
  );
}
