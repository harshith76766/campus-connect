
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../services/supabase";
import {
  Search,
  UserPlus,
  Check,
  X,
  Users,
  RefreshCw,
} from "lucide-react";

type Student = {
  id: string;
  full_name: string;
  university_domain: string;
  department: string | null;
  semester: number | null;
  bio: string | null;
  interests: string[] | null;
  avatar_url: string | null;
};

type ConnectionRequest = {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: "pending" | "accepted" | "rejected";
};

export default function CampusMatch() {
  const [students, setStudents] = useState<Student[]>([]);
  const [requests, setRequests] = useState<ConnectionRequest[]>([]);
  const [userId, setUserId] = useState("");
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("All");
  const [activeTab, setActiveTab] = useState<
    "discover" | "received" | "sent" | "connected"
  >("discover");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      const user = authData.user;

      if (!user) {
        throw new Error("Please log in to use Campus Match.");
      }

      setUserId(user.id);

      const [studentResult, requestResult] = await Promise.all([
        supabase
          .from("student_directory")
          .select("*")
          .neq("id", user.id),

        supabase
          .from("connection_requests")
          .select("*")
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`),
      ]);

      if (studentResult.error) throw studentResult.error;
      if (requestResult.error) throw requestResult.error;

      setStudents(studentResult.data || []);
      setRequests(requestResult.data || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const departments = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set(
          students
            .map((student) => student.department)
            .filter((value): value is string => Boolean(value))
        )
      ),
    ],
    [students]
  );

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const matchesSearch =
        student.full_name.toLowerCase().includes(search.toLowerCase()) ||
        (student.bio || "").toLowerCase().includes(search.toLowerCase()) ||
        (student.interests || []).some((interest) =>
          interest.toLowerCase().includes(search.toLowerCase())
        );

      const matchesDepartment =
        department === "All" || student.department === department;

      return matchesSearch && matchesDepartment;
    });
  }, [students, search, department]);

  function getRequest(studentId: string) {
    return requests.find(
      (request) =>
        (request.sender_id === userId &&
          request.receiver_id === studentId) ||
        (request.sender_id === studentId &&
          request.receiver_id === userId)
    );
  }

  async function sendRequest(studentId: string) {
    setMessage("");

    const existing = getRequest(studentId);

    if (existing) {
      setMessage("A connection request already exists.");
      return;
    }

    const { error } = await supabase
      .from("connection_requests")
      .insert({
        sender_id: userId,
        receiver_id: studentId,
      });

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Connection request sent!");
    await loadData();
  }

  async function respondToRequest(
    requestId: string,
    status: "accepted" | "rejected"
  ) {
    setMessage("");

    const { error } = await supabase
      .from("connection_requests")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", requestId)
      .eq("receiver_id", userId)
      .eq("status", "pending");

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage(
      status === "accepted"
        ? "Connection accepted!"
        : "Request rejected."
    );

    await loadData();
  }

  const receivedRequests = requests.filter(
    (request) =>
      request.receiver_id === userId && request.status === "pending"
  );

  const sentRequests = requests.filter(
    (request) =>
      request.sender_id === userId && request.status === "pending"
  );

  const connectedRequests = requests.filter(
    (request) => request.status === "accepted"
  );

  function getStudent(studentId: string) {
    return students.find((student) => student.id === studentId);
  }

  function renderStudentCard(student: Student) {
    const request = getRequest(student.id);

    let action;

    if (!request) {
      action = (
        <button
          className="match-connect-btn"
          onClick={() => sendRequest(student.id)}
        >
          <UserPlus size={17} /> Connect
        </button>
      );
    } else if (request.status === "accepted") {
      action = (
        <button className="match-connected-btn" disabled>
          <Check size={17} /> Connected
        </button>
      );
    } else if (request.status === "rejected") {
      action = (
        <button className="match-muted-btn" disabled>
          Request declined
        </button>
      );
    } else if (request.sender_id === userId) {
      action = (
        <button className="match-muted-btn" disabled>
          Request sent
        </button>
      );
    } else {
      action = (
        <div className="match-actions">
          <button
            className="match-connect-btn"
            onClick={() => respondToRequest(request.id, "accepted")}
          >
            <Check size={16} /> Accept
          </button>
          <button
            className="match-reject-btn"
            onClick={() => respondToRequest(request.id, "rejected")}
          >
            <X size={16} /> Reject
          </button>
        </div>
      );
    }

    return (
      <article className="match-card" key={student.id}>
        <div className="match-avatar">
          {student.avatar_url ? (
            <img src={student.avatar_url} alt={student.full_name} />
          ) : (
            student.full_name.charAt(0).toUpperCase()
          )}
        </div>

        <h3>{student.full_name}</h3>

        <p className="match-department">
          {student.department || "Department not added"}
          {student.semester ? ` • Semester ${student.semester}` : ""}
        </p>

        <p className="match-bio">
          {student.bio || "This student hasn't added a bio yet."}
        </p>

        <div className="match-interests">
          {(student.interests || []).slice(0, 5).map((interest) => (
            <span key={interest}>{interest}</span>
          ))}
        </div>

        {action}
      </article>
    );
  }

  function renderRequestList(
    list: ConnectionRequest[],
    type: "received" | "sent" | "connected"
  ) {
    if (list.length === 0) {
      return <p className="match-empty">No requests to display.</p>;
    }

    return (
      <div className="match-grid">
        {list.map((request) => {
          const otherId =
            request.sender_id === userId
              ? request.receiver_id
              : request.sender_id;

          const student = getStudent(otherId);

          if (!student) return null;

          return (
            <div key={request.id}>
              {renderStudentCard(student)}
              {type === "sent" && (
                <p className="match-status">Waiting for response</p>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <main className="campus-match-page">
      <header className="match-header">
        <div>
          <span className="match-eyebrow">CAMPUS COMMUNITY</span>
          <h1>Campus Match</h1>
          <p>Find people who share your interests and ambitions.</p>
        </div>

        <button className="match-refresh" onClick={loadData}>
          <RefreshCw size={17} /> Refresh
        </button>
      </header>

      <nav className="match-tabs">
        <button
          className={activeTab === "discover" ? "active" : ""}
          onClick={() => setActiveTab("discover")}
        >
          <Search size={16} /> Discover
        </button>

        <button
          className={activeTab === "received" ? "active" : ""}
          onClick={() => setActiveTab("received")}
        >
          Received ({receivedRequests.length})
        </button>

        <button
          className={activeTab === "sent" ? "active" : ""}
          onClick={() => setActiveTab("sent")}
        >
          Sent ({sentRequests.length})
        </button>

        <button
          className={activeTab === "connected" ? "active" : ""}
          onClick={() => setActiveTab("connected")}
        >
          <Users size={16} /> Connected ({connectedRequests.length})
        </button>
      </nav>

      {message && <p className="match-message">{message}</p>}

      {error && (
        <div className="match-error">
          {error}
          <button onClick={loadData}>Try again</button>
        </div>
      )}

      {loading ? (
        <p className="match-empty">Loading students...</p>
      ) : (
        <>
          {activeTab === "discover" && (
            <>
              <div className="match-filters">
                <div className="match-search">
                  <Search size={18} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search students or interests..."
                  />
                </div>

                <select
                  value={department}
                  onChange={(event) => setDepartment(event.target.value)}
                >
                  {departments.map((item) => (
                    <option key={item} value={item}>
                      {item === "All" ? "All departments" : item}
                    </option>
                  ))}
                </select>
              </div>

              {filteredStudents.length ? (
                <div className="match-grid">
                  {filteredStudents.map(renderStudentCard)}
                </div>
              ) : (
                <p className="match-empty">
                  No students found. Try changing your search or filters.
                </p>
              )}
            </>
          )}

          {activeTab === "received" &&
            renderRequestList(receivedRequests, "received")}

          {activeTab === "sent" &&
            renderRequestList(sentRequests, "sent")}

          {activeTab === "connected" &&
            renderRequestList(connectedRequests, "connected")}
        </>
      )}
    </main>
  );
}
