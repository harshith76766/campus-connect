
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, FileText, Send } from "lucide-react";
import { supabase } from "../services/supabase";

export default function PostGigRequest() {
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [department, setDepartment] = useState("CSE");
  const [semester, setSemester] = useState("1");
  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("");
  const [deadline, setDeadline] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) return;

    setError("");
    setSuccess("");

    const numericBudget = Number(budget);
    const deadlineDate = new Date(deadline);

    if (title.trim().length < 5) {
      setError("Title must contain at least 5 characters.");
      return;
    }

    if (!subject.trim() || !department.trim()) {
      setError("Please enter the subject and department.");
      return;
    }

    if (description.trim().length < 20) {
      setError("Please provide at least 20 characters describing your requirements.");
      return;
    }

    if (!Number.isFinite(numericBudget) || numericBudget <= 0) {
      setError("Enter a valid budget greater than zero.");
      return;
    }

    if (
      !deadline ||
      Number.isNaN(deadlineDate.getTime()) ||
      deadlineDate <= new Date()
    ) {
      setError("Please select a future deadline.");
      return;
    }

    setSubmitting(true);

    try {
      // 1. Verify logged-in user
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      const user = authData.user;

      if (!user) {
        navigate("/login");
        return;
      }

      // 2. Get university domain
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("university_domain")
        .eq("id", user.id)
        .single();

      if (profileError) {
        throw new Error(
          "Could not load your student profile: " + profileError.message
        );
      }

      if (!profile?.university_domain) {
        throw new Error(
          "Your university domain is missing from your profile."
        );
      }

      // 3. Insert request into Supabase
      const { error: insertError } = await supabase
        .from("gig_requests")
        .insert({
          buyer_id: user.id,
          university_domain: profile.university_domain,
          title: title.trim(),
          subject: subject.trim(),
          department: department.trim(),
          semester: Number(semester),
          description: description.trim(),
          budget: numericBudget,
          deadline: deadlineDate.toISOString(),
          status: "open",
        });

      if (insertError) {
        throw new Error(
          "Could not save your request: " + insertError.message
        );
      }

      setSuccess("Your request has been published successfully!");

      // 4. Redirect after successful publishing
      window.setTimeout(() => {
        navigate("/gigs");
      }, 1500);

    } catch (err: unknown) {
      console.error("Gig request publishing error:", err);

      let message = "Unable to publish your request.";

      if (err instanceof Error) {
        message = err.message;
      } else if (
        typeof err === "object" &&
        err !== null &&
        "message" in err
      ) {
        message = String(err.message);
      }

      setError(message);

    } finally {
      setSubmitting(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "12px 14px",
    border: "1px solid #d7dce5",
    borderRadius: "9px",
    fontSize: "14px",
    boxSizing: "border-box",
    background: "#fff",
    color: "#172033",
    outlineColor: "#6366f1",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: "13px",
    fontWeight: 600,
    marginBottom: "8px",
    color: "#293449",
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#f5f6fa",
        padding: "24px 16px 50px",
        color: "#172033",
      }}
    >
      <div style={{ maxWidth: "760px", margin: "0 auto" }}>
        <button
          type="button"
          onClick={() => navigate("/gigs")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            border: "none",
            background: "transparent",
            color: "#4f46e5",
            fontWeight: 600,
            cursor: "pointer",
            marginBottom: "24px",
            padding: "8px 0",
          }}
        >
          <ArrowLeft size={18} />
          Back to Campus Gigs
        </button>

        <section
          style={{
            background: "#fff",
            borderRadius: "16px",
            padding: "28px",
            boxShadow: "0 8px 30px rgba(20,30,60,0.06)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "13px",
              marginBottom: "10px",
            }}
          >
            <div
              style={{
                background: "#eef2ff",
                color: "#4f46e5",
                padding: "12px",
                borderRadius: "12px",
              }}
            >
              <FileText size={25} />
            </div>

            <div>
              <h1 style={{ fontSize: "25px", margin: 0 }}>
                Post a Gig Request
              </h1>

              <p
                style={{
                  color: "#697386",
                  fontSize: "13px",
                  margin: "5px 0 0",
                }}
              >
                Find a student who can help prepare your study materials.
              </p>
            </div>
          </div>

          <div
            style={{
              background: "#eef2ff",
              color: "#3730a3",
              padding: "13px",
              borderRadius: "9px",
              fontSize: "13px",
              lineHeight: 1.6,
              margin: "22px 0",
            }}
          >
            Describe what you need, set your budget and choose a deadline.
            Students from your university can apply to your request.
          </div>

          {error && (
            <div
              role="alert"
              style={{
                background: "#fff0f0",
                color: "#b42318",
                padding: "12px",
                borderRadius: "8px",
                marginBottom: "16px",
                fontSize: "13px",
                overflowWrap: "anywhere",
              }}
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              style={{
                background: "#ecfdf3",
                color: "#067647",
                padding: "12px",
                borderRadius: "8px",
                marginBottom: "16px",
                fontSize: "13px",
              }}
            >
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: "19px" }}>
              <label style={labelStyle}>Request title *</label>

              <input
                style={inputStyle}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Example: Engineering Mathematics Module 1 Notes"
                maxLength={120}
                required
                disabled={submitting}
              />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "16px",
                marginBottom: "19px",
              }}
            >
              <div>
                <label style={labelStyle}>Subject *</label>

                <input
                  style={inputStyle}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Example: Mathematics"
                  required
                  disabled={submitting}
                />
              </div>

              <div>
                <label style={labelStyle}>Department *</label>

                <input
                  style={inputStyle}
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Example: CSE"
                  required
                  disabled={submitting}
                />
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "16px",
                marginBottom: "19px",
              }}
            >
              <div>
                <label style={labelStyle}>Semester *</label>

                <select
                  style={inputStyle}
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  disabled={submitting}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>
                      Semester {n}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={labelStyle}>Your budget (₹) *</label>

                <input
                  style={inputStyle}
                  type="number"
                  min="1"
                  step="0.01"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder="Example: 500"
                  required
                  disabled={submitting}
                />
              </div>
            </div>

            <div style={{ marginBottom: "19px" }}>
              <label style={labelStyle}>Describe what you need *</label>

              <textarea
                style={{
                  ...inputStyle,
                  minHeight: "130px",
                  resize: "vertical",
                }}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain the topics, number of pages, handwritten or digital format, and other requirements..."
                minLength={20}
                maxLength={2000}
                required
                disabled={submitting}
              />

              <p
                style={{
                  fontSize: "11px",
                  color: "#697386",
                  textAlign: "right",
                }}
              >
                {description.length}/2000 characters
              </p>
            </div>

            <div style={{ marginBottom: "20px" }}>
              <label style={labelStyle}>Completion deadline *</label>

              <input
                style={inputStyle}
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                min={new Date(
                  Date.now() - new Date().getTimezoneOffset() * 60000
                )
                  .toISOString()
                  .slice(0, 16)}
                required
                disabled={submitting}
              />
            </div>

            <div
              style={{
                background: "#fff8e8",
                border: "1px solid #f5dfaa",
                color: "#805b14",
                padding: "13px",
                borderRadius: "9px",
                fontSize: "12px",
                lineHeight: 1.6,
                marginBottom: "20px",
              }}
            >
              <strong>Academic integrity:</strong> Requests must be for
              legitimate study materials, explanations or tutoring. Do not
              request completed assignments, lab records or examination work
              to submit as your own.
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{
                width: "100%",
                padding: "14px",
                border: "none",
                borderRadius: "10px",
                background: submitting ? "#9296b5" : "#4f46e5",
                color: "#fff",
                fontSize: "15px",
                fontWeight: 700,
                cursor: submitting ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "9px",
              }}
            >
              <Send size={17} />
              {submitting ? "Publishing request..." : "Publish Request"}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
