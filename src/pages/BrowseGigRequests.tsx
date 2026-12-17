
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Search,
  BookOpen,
  Clock,
  IndianRupee,
  Send,
  RefreshCw,
} from "lucide-react";
import { supabase } from "../services/supabase";

type GigRequest = {
  id: string;
  buyer_id: string;
  title: string;
  subject: string;
  department: string;
  semester: number;
  description: string;
  budget: number;
  deadline: string;
  status: string;
  created_at: string;
};

export default function BrowseGigRequests() {
  const navigate = useNavigate();

  const [requests, setRequests] = useState<GigRequest[]>([]);
  const [userId, setUserId] = useState("");
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [applyingId, setApplyingId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [semesterFilter, setSemesterFilter] = useState("all");

  const [selectedRequest, setSelectedRequest] =
    useState<GigRequest | null>(null);
  const [applicationMessage, setApplicationMessage] = useState("");

  const loadRequests = useCallback(async () => {
    setError("");

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError) throw authError;

    const user = authData.user;

    if (!user) {
      navigate("/login");
      return;
    }

    setUserId(user.id);

    const { data, error: requestError } = await supabase
      .from("gig_requests")
      .select(
        "id, buyer_id, title, subject, department, semester, description, budget, deadline, status, created_at"
      )
      .eq("status", "open")
      .gt("deadline", new Date().toISOString())
      .neq("buyer_id", user.id)
      .order("created_at", { ascending: false });

    if (requestError) throw requestError;

    setRequests((data || []) as GigRequest[]);

    const { data: applications, error: applicationError } =
      await supabase
        .from("gig_applications")
        .select("request_id")
        .eq("applicant_id", user.id);

    if (applicationError) throw applicationError;

    setAppliedIds(
      (applications || []).map((application) => application.request_id)
    );
  }, [navigate]);

  useEffect(() => {
    async function initialize() {
      try {
        await loadRequests();
      } catch (err) {
        console.error("Browse requests error:", err);
        setError(
          err instanceof Error ? err.message : "Unable to load requests."
        );
      } finally {
        setLoading(false);
      }
    }

    initialize();
  }, [loadRequests]);

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();

    return requests.filter((request) => {
      const matchesSearch =
        request.title.toLowerCase().includes(query) ||
        request.subject.toLowerCase().includes(query) ||
        request.department.toLowerCase().includes(query) ||
        request.description.toLowerCase().includes(query);

      const matchesSemester =
        semesterFilter === "all" ||
        request.semester === Number(semesterFilter);

      return matchesSearch && matchesSemester;
    });
  }, [requests, search, semesterFilter]);

  function formatPrice(value: number) {
    return `₹${Number(value).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;
  }

  function formatDate(value: string) {
    return new Date(value).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  async function applyForRequest() {
    if (!selectedRequest || applyingId) return;

    const message = applicationMessage.trim();

    if (message.length < 10) {
      setError("Your application message must contain at least 10 characters.");
      return;
    }

    if (selectedRequest.buyer_id === userId) {
      setError("You cannot apply to your own request.");
      return;
    }

    setApplyingId(selectedRequest.id);
    setError("");
    setSuccess("");

    try {
      // Confirm that the request is still open.
      const { data: currentRequest, error: checkError } =
        await supabase
          .from("gig_requests")
          .select("id, status, deadline")
          .eq("id", selectedRequest.id)
          .single();

      if (checkError) throw checkError;

      if (
        currentRequest.status !== "open" ||
        new Date(currentRequest.deadline) <= new Date()
      ) {
        throw new Error("This request is no longer accepting applications.");
      }

      const { error: insertError } = await supabase
        .from("gig_applications")
        .insert({
          request_id: selectedRequest.id,
          applicant_id: userId,
          message,
          status: "pending",
        });

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error("You have already applied to this request.");
        }

        throw insertError;
      }

      setAppliedIds((previous) => [
        ...previous,
        selectedRequest.id,
      ]);

      setSuccess("Your application was submitted successfully!");
      setSelectedRequest(null);
      setApplicationMessage("");
    } catch (err) {
      console.error("Application submission error:", err);
      setError(
        err instanceof Error ? err.message : "Unable to submit application."
      );
    } finally {
      setApplyingId("");
    }
  }

  if (loading) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        color: "#4f46e5",
        fontWeight: 600,
      }}>
        Loading available requests...
      </div>
    );
  }

  return (
    <main style={{
      minHeight: "100vh",
      background: "#f5f6fa",
      padding: "24px 16px 50px",
      color: "#172033",
    }}>
      <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
        <button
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
            marginBottom: "22px",
          }}
        >
          <ArrowLeft size={18} />
          Back to Campus Gigs
        </button>

        <header style={{ marginBottom: "25px" }}>
          <span style={{
            color: "#4f46e5",
            fontSize: "12px",
            fontWeight: 700,
            letterSpacing: "1px",
          }}>
            STUDENT OPPORTUNITIES
          </span>

          <h1 style={{ fontSize: "30px", margin: "8px 0" }}>
            Browse Gig Requests
          </h1>

          <p style={{ color: "#697386", margin: 0 }}>
            Find students who need study materials prepared.
            Apply to requests and earn by sharing your knowledge.
          </p>
        </header>

        <section style={{
          background: "#eef2ff",
          borderRadius: "13px",
          padding: "18px",
          marginBottom: "22px",
          display: "flex",
          alignItems: "center",
          gap: "13px",
        }}>
          <IndianRupee size={25} color="#4f46e5" />
          <div>
            <strong style={{ color: "#3730a3" }}>
              You receive 90% of the published budget
            </strong>
            <p style={{
              fontSize: "12px",
              color: "#555f91",
              margin: "5px 0 0",
            }}>
              Campus Connect keeps a 10% commission. The publisher controls
              the price. No price negotiation.
            </p>
          </div>
        </section>

        {error && (
          <div role="alert" style={{
            background: "#fff0f0",
            color: "#b42318",
            padding: "12px",
            borderRadius: "9px",
            marginBottom: "15px",
            fontSize: "13px",
            overflowWrap: "anywhere",
          }}>
            {error}
          </div>
        )}

        {success && (
          <div role="status" style={{
            background: "#ecfdf3",
            color: "#067647",
            padding: "12px",
            borderRadius: "9px",
            marginBottom: "15px",
            fontSize: "13px",
          }}>
            {success}
          </div>
        )}

        <div style={{
          display: "flex",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "22px",
        }}>
          <div style={{
            flex: "1 1 240px",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            background: "#fff",
            border: "1px solid #dce1eb",
            borderRadius: "9px",
            padding: "0 13px",
          }}>
            <Search size={18} color="#697386" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search requests or subjects..."
              style={{
                border: "none",
                outline: "none",
                width: "100%",
                padding: "13px 0",
                color: "#172033",
                background: "transparent",
              }}
            />
          </div>

          <select
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            style={{
              padding: "12px",
              borderRadius: "9px",
              border: "1px solid #dce1eb",
              background: "#fff",
              color: "#172033",
            }}
          >
            <option value="all">All semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((number) => (
              <option key={number} value={number}>
                Semester {number}
              </option>
            ))}
          </select>

          <button
            onClick={async () => {
              try {
                setLoading(true);
                await loadRequests();
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : "Refresh failed."
                );
              } finally {
                setLoading(false);
              }
            }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "7px",
              padding: "12px 15px",
              borderRadius: "9px",
              border: "1px solid #dce1eb",
              background: "#fff",
              color: "#293449",
              cursor: "pointer",
            }}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        <div style={{ marginBottom: "15px", color: "#697386", fontSize: "13px" }}>
          {filteredRequests.length} available requests
        </div>

        {filteredRequests.length === 0 ? (
          <section style={{
            background: "#fff",
            borderRadius: "14px",
            padding: "45px 20px",
            textAlign: "center",
          }}>
            <BookOpen size={42} color="#9ca3af" />
            <h3>No requests found</h3>
            <p style={{ color: "#697386", fontSize: "13px" }}>
              Try another search or check back later for new requests.
            </p>
          </section>
        ) : (
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: "18px",
          }}>
            {filteredRequests.map((request) => {
              const writerEarnings = Number(
                (Number(request.budget) * 0.9).toFixed(2)
              );

              const alreadyApplied = appliedIds.includes(request.id);

              return (
                <article
                  key={request.id}
                  style={{
                    background: "#fff",
                    border: "1px solid #e4e7ee",
                    borderRadius: "14px",
                    padding: "20px",
                    boxShadow: "0 5px 18px rgba(20,30,60,0.04)",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <div style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "8px",
                    marginBottom: "15px",
                  }}>
                    <span style={{
                      background: "#eef2ff",
                      color: "#4338ca",
                      padding: "6px 10px",
                      borderRadius: "20px",
                      fontSize: "11px",
                      fontWeight: 700,
                    }}>
                      {request.department}
                    </span>

                    <span style={{
                      color: "#697386",
                      fontSize: "12px",
                    }}>
                      Semester {request.semester}
                    </span>
                  </div>

                  <h3 style={{
                    fontSize: "18px",
                    margin: "0 0 7px",
                    lineHeight: 1.4,
                  }}>
                    {request.title}
                  </h3>

                  <p style={{
                    color: "#4f46e5",
                    fontSize: "13px",
                    margin: "0 0 12px",
                  }}>
                    {request.subject}
                  </p>

                  <p style={{
                    color: "#697386",
                    fontSize: "13px",
                    lineHeight: 1.6,
                    flex: 1,
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                  }}>
                    {request.description}
                  </p>

                  <div style={{
                    background: "#ecfdf3",
                    padding: "13px",
                    borderRadius: "10px",
                    margin: "12px 0",
                  }}>
                    <span style={{
                      fontSize: "11px",
                      color: "#067647",
                    }}>
                      YOUR EARNINGS (90%)
                    </span>

                    <h2 style={{
                      color: "#067647",
                      margin: "4px 0",
                      fontSize: "26px",
                    }}>
                      {formatPrice(writerEarnings)}
                    </h2>

                    <span style={{
                      color: "#697386",
                      fontSize: "11px",
                    }}>
                      Publisher's budget: {formatPrice(Number(request.budget))}
                    </span>
                  </div>

                  <div style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "7px",
                    color: "#697386",
                    fontSize: "12px",
                    marginBottom: "15px",
                  }}>
                    <Clock size={15} />
                    Deadline: {formatDate(request.deadline)}
                  </div>

                  {alreadyApplied ? (
                    <button
                      disabled
                      style={{
                        padding: "12px",
                        border: "none",
                        borderRadius: "9px",
                        background: "#e5e7eb",
                        color: "#4b5563",
                        fontWeight: 600,
                        cursor: "not-allowed",
                      }}
                    >
                      Application submitted
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setError("");
                        setSelectedRequest(request);
                        setApplicationMessage("");
                      }}
                      style={{
                        padding: "12px",
                        border: "none",
                        borderRadius: "9px",
                        background: "#4f46e5",
                        color: "#fff",
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <Send size={16} />
                      Apply for this request
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {selectedRequest && (
        <div
          onClick={() => {
            if (!applyingId) setSelectedRequest(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15,23,42,0.6)",
            display: "grid",
            placeItems: "center",
            padding: "16px",
            zIndex: 1000,
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="apply-title"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#fff",
              width: "100%",
              maxWidth: "480px",
              borderRadius: "16px",
              padding: "25px",
              boxSizing: "border-box",
            }}
          >
            <h2 id="apply-title" style={{ marginTop: 0 }}>
              Apply for request
            </h2>

            <p style={{ fontSize: "14px", color: "#697386" }}>
              {selectedRequest.title}
            </p>

            <div style={{
              background: "#ecfdf3",
              padding: "13px",
              borderRadius: "9px",
              marginBottom: "18px",
            }}>
              <span style={{ fontSize: "11px", color: "#067647" }}>
                YOUR EARNINGS
              </span>
              <h2 style={{ color: "#067647", margin: "4px 0" }}>
                {formatPrice(Number((Number(selectedRequest.budget) * 0.9).toFixed(2)))}
              </h2>
              <span style={{ fontSize: "11px", color: "#697386" }}>
                Fixed price. You cannot negotiate the publisher's budget.
              </span>
            </div>

            <label style={{
              display: "block",
              fontSize: "13px",
              fontWeight: 600,
              marginBottom: "8px",
            }}>
              Why are you suitable for this request?
            </label>

            <textarea
              value={applicationMessage}
              onChange={(e) => setApplicationMessage(e.target.value)}
              placeholder="Describe your experience and how you will prepare the requested materials..."
              minLength={10}
              maxLength={1000}
              rows={5}
              disabled={!!applyingId}
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "12px",
                borderRadius: "9px",
                border: "1px solid #d7dce5",
                resize: "vertical",
                fontSize: "13px",
                color: "#172033",
              }}
            />

            <p style={{
              color: "#697386",
              fontSize: "11px",
              textAlign: "right",
            }}>
              {applicationMessage.length}/1000 characters
            </p>

            {error && (
              <p style={{
                color: "#b42318",
                fontSize: "12px",
                overflowWrap: "anywhere",
              }}>
                {error}
              </p>
            )}

            <div style={{
              display: "flex",
              gap: "10px",
              marginTop: "15px",
            }}>
              <button
                onClick={() => {
                  setSelectedRequest(null);
                  setError("");
                }}
                disabled={!!applyingId}
                style={{
                  flex: 1,
                  padding: "12px",
                  border: "1px solid #d7dce5",
                  borderRadius: "9px",
                  background: "#fff",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>

              <button
                onClick={applyForRequest}
                disabled={!!applyingId}
                style={{
                  flex: 1,
                  padding: "12px",
                  border: "none",
                  borderRadius: "9px",
                  background: "#4f46e5",
                  color: "#fff",
                  fontWeight: 700,
                  cursor: applyingId ? "not-allowed" : "pointer",
                }}
              >
                {applyingId ? "Applying..." : "Submit application"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
