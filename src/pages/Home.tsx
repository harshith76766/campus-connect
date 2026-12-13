
import {
  ArrowRight,
  Users,
  Briefcase,
  ShoppingBag,
  MessageCircle,
} from "lucide-react";

import { Link } from "react-router-dom";
import "../App.css";

export default function Home() {
  return (
    <div className="app">

      {/* NAVIGATION */}
      <nav className="navbar">
        <div className="logo">
          <span className="logo-icon">C</span>
          CampusConnect
        </div>

        <div className="nav-links">
          <a href="#features">Features</a>
          <a href="#about">About</a>
          <a href="#community">Community</a>
        </div>

        <div className="nav-actions">
          <Link to="/login">
            <button className="login">Log in</button>
          </Link>

          <Link to="/register">
            <button className="signup">
              Get started <ArrowRight size={16} />
            </button>
          </Link>
        </div>
      </nav>

      {/* HERO SECTION */}
      <main>
        <section className="hero">

          <div className="tag">
            🎓 Your campus, connected
          </div>

          <h1>
            College life is better
            <span> when we're connected.</span>
          </h1>

          <p>
            Meet students, discover opportunities,
            find services and experience your
            university community in one place.
          </p>

          <div className="hero-buttons">
            <Link to="/register">
              <button className="primary">
                Join Campus Connect
                <ArrowRight size={18} />
              </button>
            </Link>

            <a href="#features">
              <button className="secondary">
                Explore community
              </button>
            </a>
          </div>

          <div className="hero-note">
            Built for students. Powered by community.
          </div>

        </section>

        {/* FEATURES */}
        <section className="features" id="features">

          <div className="section-heading">
            <span>WHAT YOU CAN DO</span>
            <h2>Everything campus, in one place.</h2>
          </div>

          <div className="feature-grid">

            <Feature
              icon={<Users />}
              title="Campus Match"
              description="Discover students with similar interests and connect."
            />

            <Feature
              icon={<Briefcase />}
              title="Campus Gigs"
              description="Find tutoring, freelance work and student services."
            />

            <Feature
              icon={<ShoppingBag />}
              title="Marketplace"
              description="Buy and sell products within your campus community."
            />

            <Feature
              icon={<MessageCircle />}
              title="Messaging"
              description="Connect and communicate with fellow students."
            />

          </div>
        </section>

        {/* FOOTER */}
        <footer id="about">
          <div className="logo">
            <span className="logo-icon">C</span>
            CampusConnect
          </div>

          <p>Connecting students. Creating opportunities.</p>

          <span>© 2026 Campus Connect</span>
        </footer>

      </main>
    </div>
  );
}

function Feature({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="feature-card">
      <div className="feature-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}
