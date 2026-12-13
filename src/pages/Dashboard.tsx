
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
        "Discover students, find friends and connect with people who share your interests.",
      icon: Users,
      path: "/campus-match",
      color: "purple",
    },
    {
      title: "Campus Gigs",
      description:
        "Explore student services, tutoring and opportunities to earn.",
      icon: BriefcaseBusiness,
      path: "/gigs",
      color: "blue",
    },
    {
      title: "Marketplace",
      description:
        "Buy and sell books, electronics and other student essentials.",
      icon: ShoppingBag,
      path: "/marketplace",
      color: "orange",
    },
    {
      title: "Messages",
      description:
        "Communicate with your campus connections.",
      icon: MessageCircle,
      path: "/messages",
      color: "green",
    },
  ];

  if (loading) {
    return (
      <div className="dashboard-loading">
        Loading your dashboard...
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

  return (
    <div className="dashboard-page">
      <header className="dashboard-navbar">
        <div className="dashboard-brand">
          <GraduationCap size={28} />
          <span>Campus Connect</span>
        </div>

        <div className="dashboard-nav-actions">
          <button
            className="dashboard-profile-btn"
            onClick={() => navigate("/profile")}
          >
            <UserCircle size={19} />
            Profile
          </button>

          <button
            className="dashboard-logout-btn"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </header>

      <main className="dashboard-content">
        <section className="dashboard-welcome">
          <div>
            <span className="dashboard-eyebrow">
              YOUR CAMPUS, YOUR COMMUNITY
            </span>

            <h1>
              Welcome back, {profile?.full_name || "Student"}!
            </h1>

            <p>
              Connect, collaborate and discover opportunities
              around your university.
            </p>

            {profile?.department && (
              <span className="dashboard-student-info">
                {profile.department}
                {profile.semester
                  ? ` • Semester ${profile.semester}`
                  : ""}
              </span>
            )}
          </div>

          <div className="dashboard-welcome-icon">
            <GraduationCap size={70} />
          </div>
        </section>

        <section className="dashboard-section">
          <div className="dashboard-section-heading">
            <div>
              <h2>Explore Campus Connect</h2>
              <p>Everything you need in one campus community.</p>
            </div>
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
                  <div
                    className={`dashboard-feature-icon ${feature.color}`}
                  >
                    <Icon size={27} />
                  </div>

                  <h3>{feature.title}</h3>

                  <p>{feature.description}</p>

                  <span className="dashboard-feature-link">
                    Explore <ArrowRight size={16} />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {error && <p className="dashboard-error">{error}</p>}
    </div>
  );
}
