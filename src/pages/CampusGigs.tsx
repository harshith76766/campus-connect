
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  BriefcaseBusiness,
  FileText,
  Filter,
  Plus,
  Search,
  Upload,
  X,
  Eye,
} from "lucide-react";
import { supabase } from "../services/supabase";

type Gig = {
  id: string;
  seller_id: string;
  gig_type: "study_notes" | "record_writing";
  title: string;
  subject: string;
  department: string;
  semester: number;
  description: string;
  price: number;
  file_path: string | null;
  preview_path: string | null;
  created_at: string;
  seller_name?: string;
  file_url?: string;
};

type GigType = "study_notes" | "record_writing";

export default function CampusGigs() {
  const navigate = useNavigate();

  const [gigs, setGigs] = useState<Gig[]>([]);
  const [userId, setUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [semesterFilter, setSemesterFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [gigType, setGigType] = useState<GigType>("study_notes");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [department, setDepartment] = useState("");
  const [semester, setSemester] = useState("1");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [policyAccepted, setPolicyAccepted] = useState(false);

  const loadGigs = useCallback(async () => {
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

    const { data, error: gigsError } = await supabase
      .from("campus_gigs")
      .select(
        "id, seller_id, gig_type, title, subject, department, semester, description, price, file_path, preview_path, created_at"
      )
      .eq("status", "published")
      .order("created_at", { ascending: false });

    if (gigsError) throw gigsError;

    const rows = (data || []) as Gig[];

    const sellerIds = Array.from(
      new Set(rows.map((gig) => gig.seller_id))
    );

    let sellerNames: Record<string, string> = {};

    if (sellerIds.length > 0) {
      const { data: sellers } = await supabase
        .from("student_directory")
        .select("id, full_name")
        .in("id", sellerIds);

      (sellers || []).forEach((seller) => {
        sellerNames[seller.id] = seller.full_name;
      });
    }

    const gigsWithUrls = await Promise.all(
      rows.map(async (gig) => {
        const path = gig.preview_path || gig.file_path;

        if (!path) {
          return {
            ...gig,
            seller_name: sellerNames[gig.seller_id] || "Campus student",
          };
        }

        const { data: signedData } = await supabase.storage
          .from("campus-gig-files")
          .createSignedUrl(path, 3600);

        return {
          ...gig,
          seller_name: sellerNames[gig.seller_id] || "Campus student",
          file_url: signedData?.signedUrl || "",
        };
      })
    );

    setGigs(gigsWithUrls);
  }, [navigate]);

  useEffect(() => {
    async function initialize() {
      try {
        await loadGigs();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load listings."
        );
      } finally {
        setLoading(false);
      }
    }

    initialize();
  }, [loadGigs]);

  const filteredGigs = useMemo(() => {
    return gigs.filter((gig) => {
      const query = search.toLowerCase();

      const matchesSearch =
        gig.title.toLowerCase().includes(query) ||
        gig.subject.toLowerCase().includes(query) ||
        gig.description.toLowerCase().includes(query) ||
        gig.department.toLowerCase().includes(query);

      const matchesType =
        typeFilter === "all" || gig.gig_type === typeFilter;

      const matchesSemester =
        semesterFilter === "all" ||
        gig.semester === Number(semesterFilter);

      return matchesSearch && matchesType && matchesSemester;
    });
  }, [gigs, search, typeFilter, semesterFilter]);

  function resetForm() {
    setTitle("");
    setSubject("");
    setDepartment("");
    setSemester("1");
    setDescription("");
    setPrice("");
    setSelectedFile(null);
    setPolicyAccepted(false);
    setGigType("study_notes");
  }

  async function createGig(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!userId) {
      setError("Please log in again.");
      return;
    }

    if (!policyAccepted) {
      setError("Please accept the academic integrity policy.");
      return;
    }

    if (gigType === "study_notes" && !selectedFile) {
      setError("Please upload your study notes PDF.");
      return;
    }

    if (selectedFile) {
      const allowedTypes = [
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/webp",
      ];

      if (!allowedTypes.includes(selectedFile.type)) {
        setError("Only PDF, JPEG, PNG and WebP files are allowed.");
        return;
      }

      if (selectedFile.size > 10 * 1024 * 1024) {
        setError("File size must be 10 MB or less.");
        return;
      }
    }

    const numericPrice = Number(price);

    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setError("Enter a valid price.");
      return;
    }

    setUploading(true);

    let uploadedPath: string | null = null;

    try {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("university_domain")
        .eq("id", userId)
        .single();

      if (profileError) throw profileError;

      if (selectedFile) {
        const extension =
          selectedFile.name.split(".").pop()?.toLowerCase() || "file";

        uploadedPath = `${userId}/${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("campus-gig-files")
          .upload(uploadedPath, selectedFile, {
            cacheControl: "3600",
            upsert: false,
            contentType: selectedFile.type,
          });

        if (uploadError) throw uploadError;
      }

      const { error: insertError } = await supabase
        .from("campus_gigs")
        .insert({
          seller_id: userId,
          university_domain: profile.university_domain,
          gig_type: gigType,
          title: title.trim(),
          subject: subject.trim(),
          department: department.trim(),
          semester: Number(semester),
          description: description.trim(),
          price: numericPrice,
          file_path:
            gigType === "study_notes" ? uploadedPath : null,
          preview_path:
            gigType === "record_writing" ? uploadedPath : null,
          content_policy_acknowledged: true,
          status: "published",
        });

      if (insertError) throw insertError;

      setSuccess("Your listing has been published!");
      setShowForm(false);
      resetForm();

      await loadGigs();
    } catch (err) {
      if (uploadedPath) {
        await supabase.storage
          .from("campus-gig-files")
          .remove([uploadedPath]);
      }

      setError(
        err instanceof Error
          ? err.message
          : "Unable to publish listing."
      );
    } finally {
      setUploading(false);
    }
  }

  function formatPrice(value: number) {
    return value === 0
      ? "Free"
      : `₹${Number(value).toLocaleString("en-IN")}`;
  }

  function getGigLabel(type: GigType) {
    return type === "study_notes" ? "Study Notes" : "Record Writing";
  }

  if (loading) {
    return (
      <div className="gigs-loading">
        Loading Campus Gigs...
      </div>
    );
  }

  return (
    <main className="gigs-page">
      <header className="gigs-navbar">
        <button
          className="gigs-back-btn"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={18} />
          Dashboard
        </button>

        <div className="gigs-brand">
          <BriefcaseBusiness size={24} />
          Campus Gigs
        </div>

        <button
          className="gigs-create-btn"
          onClick={() => setShowForm(true)}
        >
          <Plus size={18} />
          Create listing
        </button>
      </header>

      <section className="gigs-hero">
        <span>STUDENT SERVICES & RESOURCES</span>
        <h1>Learn. Share. Earn.</h1>
        <p>
          Discover study materials and useful academic services
          from students at your university.
        </p>
      </section>

      <section className="gigs-category-grid">
        <button
          className={`gigs-category-card ${
            typeFilter === "study_notes" ? "active" : ""
          }`}
          onClick={() =>
            setTypeFilter(
              typeFilter === "study_notes" ? "all" : "study_notes"
            )
          }
        >
          <div className="gigs-category-icon notes">
            <BookOpen size={27} />
          </div>
          <div>
            <h3>Student Notes</h3>
            <p>Handwritten and digital study materials.</p>
          </div>
        </button>

        <button
          className={`gigs-category-card ${
            typeFilter === "record_writing" ? "active" : ""
          }`}
          onClick={() =>
            setTypeFilter(
              typeFilter === "record_writing"
                ? "all"
                : "record_writing"
            )
          }
        >
          <div className="gigs-category-icon records">
            <FileText size={27} />
          </div>
          <div>
            <h3>Record Writing</h3>
            <p>Formatting, diagrams and proofreading help.</p>
          </div>
        </button>
      </section>

      {error && <div className="gigs-error">{error}</div>}
      {success && <div className="gigs-success">{success}</div>}

      <section className="gigs-listing-section">
        <div className="gigs-section-heading">
          <div>
            <h2>Explore listings</h2>
            <p>{filteredGigs.length} listings available</p>
          </div>

          <button
            className="gigs-refresh-btn"
            onClick={async () => {
              try {
                await loadGigs();
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : "Unable to refresh listings."
                );
              }
            }}
          >
            <Filter size={16} />
            Refresh
          </button>
        </div>

        <div className="gigs-filters">
          <div className="gigs-search">
            <Search size={18} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search notes, subjects or services..."
            />
          </div>

          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
          >
            <option value="all">All categories</option>
            <option value="study_notes">Student Notes</option>
            <option value="record_writing">Record Writing</option>
          </select>

          <select
            value={semesterFilter}
            onChange={(event) => setSemesterFilter(event.target.value)}
          >
            <option value="all">All semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((number) => (
              <option key={number} value={number}>
                Semester {number}
              </option>
            ))}
          </select>
        </div>

        {filteredGigs.length === 0 ? (
          <div className="gigs-empty">
            <BookOpen size={42} />
            <h3>No listings found</h3>
            <p>
              Try changing your filters or create the first listing.
            </p>
            <button onClick={() => setShowForm(true)}>
              Create a listing
            </button>
          </div>
        ) : (
          <div className="gigs-grid">
            {filteredGigs.map((gig) => (
              <article className="gig-card" key={gig.id}>
                <div className="gig-card-top">
                  <span
                    className={`gig-type-badge ${
                      gig.gig_type === "study_notes"
                        ? "notes-badge"
                        : "records-badge"
                    }`}
                  >
                    {getGigLabel(gig.gig_type)}
                  </span>

                  <span className="gig-price">
                    {formatPrice(gig.price)}
                  </span>
                </div>

                <h3>{gig.title}</h3>

                <p className="gig-subject">
                  {gig.subject} · Semester {gig.semester}
                </p>

                <p className="gig-description">
                  {gig.description}
                </p>

                <div className="gig-meta">
                  <span>{gig.department}</span>
                  <span>By {gig.seller_name}</span>
                </div>

                {gig.file_url && (
                  <a
                    className="gig-preview-btn"
                    href={gig.file_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Eye size={16} />
                    Preview file
                  </a>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {showForm && (
        <div className="gigs-modal-backdrop">
          <section
            className="gigs-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="gig-form-title"
          >
            <header className="gigs-modal-header">
              <div>
                <span>NEW CAMPUS LISTING</span>
                <h2 id="gig-form-title">Create a listing</h2>
              </div>

              <button
                className="gigs-close-btn"
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                  setError("");
                }}
                aria-label="Close form"
              >
                <X size={21} />
              </button>
            </header>

            <form className="gigs-form" onSubmit={createGig}>
              <label>Listing category</label>
              <select
                value={gigType}
                onChange={(event) =>
                  setGigType(event.target.value as GigType)
                }
              >
                <option value="study_notes">Student Notes</option>
                <option value="record_writing">Record Writing</option>
              </select>

              <label>Title</label>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Example: Engineering Mathematics Module 1 Notes"
                minLength={5}
                maxLength={120}
                required
              />

              <div className="gigs-form-row">
                <div>
                  <label>Subject</label>
                  <input
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                    placeholder="Example: Mathematics"
                    required
                  />
                </div>

                <div>
                  <label>Department</label>
                  <input
                    value={department}
                    onChange={(event) =>
                      setDepartment(event.target.value)
                    }
                    placeholder="Example: CSE"
                    required
                  />
                </div>
              </div>

              <div className="gigs-form-row">
                <div>
                  <label>Semester</label>
                  <select
                    value={semester}
                    onChange={(event) => setSemester(event.target.value)}
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((number) => (
                      <option key={number} value={number}>
                        Semester {number}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label>Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                    placeholder="Example: 49"
                    required
                  />
                </div>
              </div>

              <label>Description</label>
              <textarea
                value={description}
                onChange={(event) =>
                  setDescription(event.target.value)
                }
                placeholder="Describe the material or service..."
                minLength={20}
                maxLength={2000}
                rows={4}
                required
              />

              <label>
                {gigType === "study_notes"
                  ? "Upload notes PDF (required)"
                  : "Upload sample preview (optional)"}
              </label>

              <label className="gigs-file-upload">
                <Upload size={21} />
                <span>
                  {selectedFile
                    ? selectedFile.name
                    : "Choose PDF or image (maximum 10 MB)"}
                </span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={(event) =>
                    setSelectedFile(event.target.files?.[0] || null)
                  }
                />
              </label>

              <label className="gigs-policy">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  onChange={(event) =>
                    setPolicyAccepted(event.target.checked)
                  }
                />
                <span>
                  I confirm that I own or have permission to share this
                  material. I will not offer completed academic work for
                  submission as another student's own work.
                </span>
              </label>

              <button
                className="gigs-submit-btn"
                type="submit"
                disabled={uploading}
              >
                {uploading ? "Publishing..." : "Publish listing"}
              </button>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
