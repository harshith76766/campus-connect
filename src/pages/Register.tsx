
import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../services/supabase";

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const cleanEmail = email.trim().toLowerCase();
      const domain = cleanEmail.split("@")[1];

      if (!domain) {
        throw new Error("Enter a valid university email.");
      }

      if (password.length < 8) {
        throw new Error("Password must contain at least 8 characters.");
      }

     const { data: university, error: lookupError } = await supabase
    .from("email_domains")
    .select("domain")
    .eq("domain", domain)
    .eq("is_active", true)
    .maybeSingle();
      if (lookupError) {
        console.error("University lookup error:", lookupError);
        throw new Error(
          "Database error: " + lookupError.message
        );
      }

      if (!university) {
        throw new Error(
          `University domain '${domain}' is not registered.`
        );
      }

      // Register student
      const { data, error: signupError } =
        await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: name.trim(),
            },
          },
        });

      if (signupError) {
        console.error("Signup error:", signupError);
        throw signupError;
      }

      if (data.user && !data.session) {
        setMessage(
          "Account created! Please check your email and verify your account."
        );
      } else {
        setMessage("Account created successfully!");
      }

      setName("");
      setEmail("");
      setPassword("");

    } catch (err) {
      console.error("Registration error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">

        <Link to="/" className="back-link">
          ← Home
        </Link>

        <h1>Create your account</h1>
        <p>Join your university community.</p>

        <form onSubmit={handleRegister}>

          <label>Full name</label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Your full name"
            required
          />

          <label>University email</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="name@presidencyuniversity.in"
            required
          />

          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            minLength={8}
            required
          />

          {error && (
            <p className="auth-error">{error}</p>
          )}

          {message && (
            <p className="auth-message">{message}</p>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading ? "Creating account..." : "Create account"}
          </button>

        </form>

        <p className="auth-switch">
          Already have an account?{" "}
          <Link to="/login">Log in</Link>
        </p>

      </div>
    </div>
  );
}
