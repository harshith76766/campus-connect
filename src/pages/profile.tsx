
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../services/supabase";

interface StudentProfile {
  id: string;
  full_name: string;
  email: string;
  university_domain: string;
  department: string;
  semester: number | null;
  bio: string;
  interests: string[];
  avatar_url: string | null;
}

export default function Profile() {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [semester, setSemester] = useState("1");
  const [bio, setBio] = useState("");
  const [interests, setInterests] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [email, setEmail] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fileInput = useRef<HTMLInputElement>(null);

  // Load student profile
  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        throw new Error("Please log in to view your profile.");
      }

      setEmail(user.email || "");

      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (!data) {
        throw new Error(
          "Profile not found. Please contact support."
        );
      }

      setProfile(data);
      setName(data.full_name || "");
      setDepartment(data.department || "");
      setSemester(String(data.semester || 1));
      setBio(data.bio || "");
      setInterests((data.interests || []).join(", "));
      setAvatarUrl(data.avatar_url || "");

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load profile."
      );
    } finally {
      setLoading(false);
    }
  }

  // Upload profile picture
  async function handleAvatarUpload(
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];

    if (!file) return;

    setError("");
    setMessage("");

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("Image size must be less than 2 MB.");
      return;
    }

    setUploading(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error("Please log in first.");

      const extension = file.name.split(".").pop() || "jpg";

      const filePath =
        `${user.id}/${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", user.id);

      if (updateError) throw updateError;

      setAvatarUrl(publicUrl);

      setProfile((previous) =>
        previous
          ? { ...previous, avatar_url: publicUrl }
          : previous
      );

      setMessage("Profile picture updated successfully!");

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Image upload failed."
      );
    } finally {
      setUploading(false);

      if (fileInput.current) {
        fileInput.current.value = "";
      }
    }
  }

  // Save profile information
  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error("Please log in first.");

      if (name.trim().length < 2) {
        throw new Error("Enter your full name.");
      }

      const semesterNumber = Number(semester);

      if (
        !Number.isInteger(semesterNumber) ||
        semesterNumber < 1 ||
        semesterNumber > 8
      ) {
        throw new Error("Semester must be between 1 and 8.");
      }

      const interestList = interests
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      const { data, error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: name.trim(),
          department: department.trim(),
          semester: semesterNumber,
          bio: bio.trim(),
          interests: interestList,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id)
        .select()
        .single();

      if (updateError) throw updateError;

      setProfile(data);
      setEditing(false);
      setMessage("Profile saved successfully!");

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save profile."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="profile-loading">
        Loading your profile...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="profile-page">
        <div className="profile-card">
          <p className="profile-error">{error}</p>
          <button onClick={loadProfile}>Try again</button>
          <Link to="/dashboard">Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <div className="profile-container">

        <header className="profile-header">
          <Link to="/dashboard" className="profile-back">
            ← Dashboard
          </Link>

          <h1>My Profile</h1>
          <p>Build your Campus Connect identity.</p>
        </header>

        <div className="profile-card">

          <div className="profile-top">
            <div className="avatar-wrapper">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Student profile"
                  className="profile-avatar"
                />
              ) : (
                <div className="profile-avatar avatar-placeholder">
                  {name.charAt(0).toUpperCase() || "S"}
                </div>
              )}

              <button
                type="button"
                className="avatar-upload"
                onClick={() => fileInput.current?.click()}
                disabled={uploading}
              >
                {uploading ? "Uploading..." : "Change photo"}
              </button>

              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                hidden
                onChange={handleAvatarUpload}
              />
            </div>

            <div className="profile-heading">
              <h2>{name || "Student"}</h2>
              <p>{email}</p>
              <span className="profile-badge">
                Campus Connect Student
              </span>
            </div>
          </div>

          {error && (
            <div className="profile-error">{error}</div>
          )}

          {message && (
            <div className="profile-success">{message}</div>
          )}

          <form onSubmit={handleSave}>

            <div className="profile-section-heading">
              <h3>Personal Information</h3>

              {!editing && (
                <button
                  type="button"
                  className="edit-button"
                  onClick={() => {
                    setMessage("");
                    setEditing(true);
                  }}
                >
                  Edit Profile
                </button>
              )}
            </div>

            <div className="profile-form-grid">

              <div className="profile-field">
                <label>Full Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!editing}
                  required
                />
              </div>

              <div className="profile-field">
                <label>University Email</label>
                <input
                  value={email}
                  disabled
                />
              </div>

              <div className="profile-field">
                <label>Department</label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  disabled={!editing}
                >
                  <option value="">Select Department</option>
                  <option value="Computer Science Engineering">
                    Computer Science Engineering
                  </option>
                  <option value="AI and Machine Learning">
                    AI and Machine Learning
                  </option>
                  <option value="Information Science">
                    Information Science
                  </option>
                  <option value="Electronics and Communication">
                    Electronics and Communication
                  </option>
                  <option value="Electrical and Electronics">
                    Electrical and Electronics
                  </option>
                  <option value="Mechanical Engineering">
                    Mechanical Engineering
                  </option>
                  <option value="Civil Engineering">
                    Civil Engineering
                  </option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="profile-field">
                <label>Semester</label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  disabled={!editing}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((number) => (
                    <option key={number} value={number}>
                      Semester {number}
                    </option>
                  ))}
                </select>
              </div>

            </div>

            <div className="profile-field full-width">
              <label>About Me</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell other students about yourself..."
                rows={4}
                maxLength={300}
                disabled={!editing}
              />
              <small>{bio.length}/300 characters</small>
            </div>

            <div className="profile-field full-width">
              <label>Interests</label>
              <input
                value={interests}
                onChange={(e) => setInterests(e.target.value)}
                placeholder="Coding, AI, Gaming, Music"
                disabled={!editing}
              />
              <small>Separate interests using commas.</small>
            </div>

            {editing && (
              <div className="profile-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => {
                    setName(profile.full_name || "");
                    setDepartment(profile.department || "");
                    setSemester(String(profile.semester || 1));
                    setBio(profile.bio || "");
                    setInterests(
                      (profile.interests || []).join(", ")
                    );
                    setEditing(false);
                    setError("");
                    setMessage("");
                  }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-button"
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Profile"}
                </button>
              </div>
            )}

          </form>

          <div className="profile-footer">
            <span>Campus Connect</span>
            <span>Connecting students, building communities.</span>
          </div>

        </div>
      </div>
    </div>
  );
}
