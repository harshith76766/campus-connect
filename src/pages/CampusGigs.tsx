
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
  const [editingGig, setEditingGig] = useState<Gig | null>(null);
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

    const sellerNames: Record<string, string> = {};

    if (sellerIds.length > 0) {
      const { data: sellers, error: sellerError } = await supabase
        .from("student_directory")
        .select("id, full_name")
        .in("id", sellerIds);

      if (sellerError) {
        console.warn("Could not load seller names:", sellerError.message);
      }

      (sellers || []).forEach((seller) => {
        sellerNames[seller.id] = seller.full_name;
      });
    }

    const gigsWithUrls = await Promise.all(
      rows.map(async (gig) => {
        const path = gig.preview_path || gig.file_path;

        let fileUrl = "";

        if (path) {
          const { data: signedData, error: signedError } =
            await supabase.storage
              .from("campus-gig-files")
              .createSignedUrl(path, 3600);

          if (signedError) {
            console.warn("File preview error:", signedError.message);
          } else {
            fileUrl = signedData?.signedUrl || "";
          }
        }

        return {
          ...gig,
          seller_name: sellerNames[gig.seller_id] || "Campus student",
          file_url: fileUrl,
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
    setEditingGig(null);
  }

  function openEditForm(gig: Gig) {
    setEditingGig(gig);
    setGigType(gig.gig_type);
    setTitle(gig.title);
    setSubject(gig.subject);
    setDepartment(gig.department);
    setSemester(String(gig.semester));
    setDescription(gig.description);
    setPrice(String(gig.price));
    setSelectedFile(null);
    setPolicyAccepted(true);
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function closeForm() {
    if (uploading) return;

    setShowForm(false);
    setError("");
    resetForm();
  }

  async function createGig(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading) return;

    setError("");
    setSuccess("");

    if (!userId) {
      setError("Your login session is missing. Please log in again.");
      return;
    }
    if (title.trim().length < 5) {
      setError("Title must contain at least 5 characters.");
      return;
    }
    if (!subject.trim() || !department.trim()) {
      setError("Please enter your subject and department.");
      return;
    }
    if (description.trim().length < 20) {
      setError("Description must contain at least 20 characters.");
      return;
    }
    if (!policyAccepted) {
      setError("Please accept the academic integrity policy.");
      return;
    }
    if (gigType === "study_notes" && !selectedFile && !editingGig?.file_path) {
      setError("Please upload your study notes PDF.");
      return;
    }

    if (selectedFile) {
      const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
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
    let uploadCompleted = false;
    let databaseSaved = false;

    try {
      let universityDomain: string | null = null;
      if (!editingGig) {
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("university_domain")
          .eq("id", userId)
          .single();
        if (profileError) {
          throw new Error("Could not load your student profile: " + profileError.message);
        }
        if (!profile?.university_domain) {
          throw new Error("Your university domain is missing from your profile.");
        }
        universityDomain = profile.university_domain;
      }

      if (selectedFile) {
        const extension = selectedFile.name.split(".").pop()?.toLowerCase() || "file";
        uploadedPath = `${userId}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from("campus-gig-files")
          .upload(uploadedPath, selectedFile, {
            cacheControl: "3600",
            upsert: false,
            contentType: selectedFile.type,
          });
        if (uploadError) throw new Error("File upload failed: " + uploadError.message);
        uploadCompleted = true;
      }

      if (editingGig) {
        const oldPath = editingGig.file_path || editingGig.preview_path;
        const finalPath = uploadedPath || oldPath;
        const updatePayload = {
          gig_type: editingGig.gig_type,
          title: title.trim(),
          subject: subject.trim(),
          department: department.trim(),
          semester: Number(semester),
          description: description.trim(),
          price: numericPrice,
          file_path: editingGig.gig_type === "study_notes" ? finalPath : null,
          preview_path: editingGig.gig_type === "record_writing" ? finalPath : null,
          content_policy_acknowledged: true,
          updated_at: new Date().toISOString(),
        };

        const { error: updateError } = await supabase
          .from("campus_gigs")
          .update(updatePayload)
          .eq("id", editingGig.id)
          .eq("seller_id", userId);
        if (updateError) throw new Error("Listing update failed: " + updateError.message);
        databaseSaved = true;

        // Delete the previous file only after the database update succeeds.
        if (uploadedPath && oldPath && oldPath !== uploadedPath) {
          const { error: removeError } = await supabase.storage
            .from("campus-gig-files")
            .remove([oldPath]);
          if (removeError) console.warn("Updated listing, but old file cleanup failed:", removeError.message);
        }

        setSuccess("Your listing has been updated successfully!");
      } else {
        const { error: insertError } = await supabase
          .from("campus_gigs")
          .insert({
            seller_id: userId,
            university_domain: universityDomain,
            gig_type: gigType,
            title: title.trim(),
            subject: subject.trim(),
            department: department.trim(),
            semester: Number(semester),
            description: description.trim(),
            price: numericPrice,
            file_path: gigType === "study_notes" ? uploadedPath : null,
            preview_path: gigType === "record_writing" ? uploadedPath : null,
            content_policy_acknowledged: true,
            status: "published",
          });
        if (insertError) throw new Error("File uploaded, but listing could not be saved: " + insertError.message);
        databaseSaved = true;
        setSuccess("Your listing has been published successfully!");
      }

      setShowForm(false);
      resetForm();
      await loadGigs();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to save listing.";
      setError(message);
      if (uploadCompleted && uploadedPath && !databaseSaved) {
        const { error: removeError } = await supabase.storage
          .from("campus-gig-files")
          .remove([uploadedPath]);
        if (removeError) console.error("Could not remove unused uploaded file:", removeError);
      }
      console.error("Campus Gigs save error:", err);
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
          onClick={() => {
            setError("");
            setSuccess("");
            setShowForm(true);
          }}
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

      {error && !showForm && (
        <div className="gigs-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="gigs-success" role="status">
          {success}
        </div>
      )}

      <section className="gigs-listing-section">
        <div className="gigs-section-heading">
          <div>
            <h2>My Listings</h2>
            <p>{gigs.filter((gig) => gig.seller_id === userId).length} listings published by you</p>
          </div>
        </div>
        {gigs.filter((gig) => gig.seller_id === userId).length === 0 ? (
          <div className="gigs-empty">
            <BriefcaseBusiness size={34} />
            <h3>You haven't published anything yet</h3>
            <p>Your listings will appear here after publishing.</p>
          </div>
        ) : (
          <div className="gigs-grid">
            {gigs.filter((gig) => gig.seller_id === userId).map((gig) => (
              <article className="gig-card" key={`mine-${gig.id}`}>
                <div className="gig-card-top">
                  <span className={`gig-type-badge ${gig.gig_type === "study_notes" ? "notes-badge" : "records-badge"}`}>
                    {getGigLabel(gig.gig_type)}
                  </span>
                  <span className="gig-price">{formatPrice(gig.price)}</span>
                </div>
                <h3>{gig.title}</h3>
                <p className="gig-subject">{gig.subject} · Semester {gig.semester}</p>
                <p className="gig-description">{gig.description}</p>
                <div className="gig-meta"><span>{gig.department}</span><span>Your listing</span></div>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "12px" }}>
                  {gig.file_url && <a className="gig-preview-btn" href={gig.file_url} target="_blank" rel="noreferrer"><Eye size={16} /> Preview file</a>}
                  <button className="gigs-create-btn" type="button" onClick={() => openEditForm(gig)}>Edit listing</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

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
                setError("");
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
            <button
              onClick={() => {
                setError("");
                setShowForm(true);
              }}
            >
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
                <span>{editingGig ? "EDIT YOUR LISTING" : "NEW CAMPUS LISTING"}</span>
                <h2 id="gig-form-title">{editingGig ? "Edit listing" : "Create a listing"}</h2>
              </div>

              <button
                className="gigs-close-btn"
                onClick={closeForm}
                disabled={uploading}
                aria-label="Close form"
              >
                <X size={21} />
              </button>
            </header>

            <form
              className="gigs-form"
              onSubmit={createGig}
              noValidate
            >
              {/* ERROR MESSAGE INSIDE THE MODAL */}
              {error && (
                <div
                  role="alert"
                  style={{
                    background: "#451c27",
                    color: "#ffb4c0",
                    border: "1px solid #b94b62",
                    padding: "13px",
                    borderRadius: "9px",
                    fontSize: "13px",
                    marginBottom: "14px",
                    overflowWrap: "anywhere",
                    lineHeight: 1.6,
                  }}
                >
                  <strong>{editingGig ? "Update failed" : "Publishing failed"}</strong>
                  <p style={{ margin: "5px 0 0" }}>{error}</p>
                </div>
              )}

              <label>Listing category</label>
              <select
                value={gigType}
                disabled={uploading || Boolean(editingGig)}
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
                disabled={uploading}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Example: Engineering Mathematics Module 1 Notes"
                required
              />

              <div className="gigs-form-row">
                <div>
                  <label>Subject</label>
                  <input
                    value={subject}
                    disabled={uploading}
                    onChange={(event) => setSubject(event.target.value)}
                    placeholder="Example: Mathematics"
                    required
                  />
                </div>

                <div>
                  <label>Department</label>
                  <input
                    value={department}
                    disabled={uploading}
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
                    disabled={uploading}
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
                    disabled={uploading}
                    onChange={(event) => setPrice(event.target.value)}
                    placeholder="Example: 49"
                    required
                  />
                </div>
              </div>

              <label>Description</label>
              <textarea
                value={description}
                disabled={uploading}
                onChange={(event) =>
                  setDescription(event.target.value)
                }
                placeholder="Describe the material or service..."
                rows={4}
                required
              />

              <label>
                {gigType === "study_notes"
                  ? "Upload notes PDF"
                  : "Upload sample preview (optional)"}
              </label>
              {editingGig && (editingGig.file_path || editingGig.preview_path) && !selectedFile && (
                <p style={{ fontSize: "12px", opacity: 0.8 }}>
                  Existing file is saved. Choose a new file only if you want to replace it.
                </p>
              )}

              <label className="gigs-file-upload">
                <Upload size={21} />
                <span>
                  {selectedFile
                    ? selectedFile.name
                    : "Choose PDF or image (maximum 10 MB)"}
                </span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                  disabled={uploading}
                  onChange={(event) => {
                    setSelectedFile(event.target.files?.[0] || null);
                    setError("");
                  }}
                />
              </label>

              <label className="gigs-policy">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  disabled={uploading}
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
                {uploading ? "Saving..." : editingGig ? "Save changes" : "Publish listing"}
              </button>

              {uploading && (
                <p style={{ textAlign: "center", fontSize: "12px" }}>
                  Please keep this page open while your file is uploading.
                </p>
              )}
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
