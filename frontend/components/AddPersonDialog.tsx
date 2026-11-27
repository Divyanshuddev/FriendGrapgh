"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Upload, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import type { CustomField, ImportantDate, Person } from "@/types";
import { Avatar } from "./Avatar";

interface AddPersonDialogProps {
  open: boolean;
  onClose: () => void;
  networkId?: string | null;
  editPerson?: Person | null;
  initialPosition?: { x: number; y: number };
  onSaved: (person: Person) => void;
}

const RELATIONSHIP_CATEGORIES = [
  "Friend",
  "Best Friend",
  "Family",
  "Cousin",
  "College Friend",
  "School Friend",
  "Colleague",
  "Classmate",
  "Business Partner",
  "Neighbor",
  "Acquaintance",
  "Other",
];

export function AddPersonDialog({
  open,
  onClose,
  networkId,
  editPerson,
  initialPosition,
  onSaved,
}: AddPersonDialogProps) {
  const groups = useAppStore((s) => s.groups);
  const [name, setName] = useState(editPerson?.name || "");
  const [nickname, setNickname] = useState(editPerson?.nickname || "");
  const [phone, setPhone] = useState(editPerson?.phone || "");
  const [email, setEmail] = useState(editPerson?.email || "");
  const [birthday, setBirthday] = useState(editPerson?.birthday || "");
  const [gender, setGender] = useState(editPerson?.gender || "");
  const [location, setLocation] = useState(editPerson?.location || "");
  const [address, setAddress] = useState(editPerson?.address || "");
  const [company, setCompany] = useState(editPerson?.company || "");
  const [jobTitle, setJobTitle] = useState(editPerson?.job_title || "");
  const [education, setEducation] = useState(editPerson?.education || "");
  const [relationshipCategory, setRelationshipCategory] = useState(
    editPerson?.relationship_category || "Friend"
  );
  const [personalWebsite, setPersonalWebsite] = useState(editPerson?.personal_website || "");
  const [socialLinksList, setSocialLinksList] = useState<{ platform: string; url: string }[]>(() =>
    Object.entries(editPerson?.social_links || {}).map(([platform, url]) => ({
      platform,
      url,
    }))
  );
  const [tagsText, setTagsText] = useState((editPerson?.tags || []).join(", "));
  const [notes, setNotes] = useState(editPerson?.notes || "");
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>(
    editPerson ? editPerson.groups.map((g) => g.id) : []
  );
  const [isFavorite, setIsFavorite] = useState(editPerson?.is_favorite || false);
  const [customFields, setCustomFields] = useState<CustomField[]>(
    editPerson?.custom_fields || []
  );
  const [importantDates, setImportantDates] = useState<ImportantDate[]>(
    editPerson?.important_dates || []
  );
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(
    editPerson?.photo_url || null
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<"basic" | "work" | "extra">("basic");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleGroup = (gid: string) => {
    setSelectedGroupIds((prev) =>
      prev.includes(gid) ? prev.filter((id) => id !== gid) : [...prev, gid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Full name is required.");
      return;
    }
    setSaving(true);
    setError(null);

    const social_links: Record<string, string> = {};
    socialLinksList.forEach((item) => {
      const p = item.platform.trim();
      const u = item.url.trim();
      if (p && u) {
        social_links[p.toLowerCase()] = u;
      }
    });

    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = {
      name: name.trim(),
      nickname: nickname.trim() || null,
      phone: phone.trim() || null,
      email: email.trim() || null,
      birthday: birthday || null,
      gender: gender.trim() || null,
      location: location.trim() || null,
      address: address.trim() || null,
      company: company.trim() || null,
      job_title: jobTitle.trim() || null,
      education: education.trim() || null,
      relationship_category: relationshipCategory || null,
      personal_website: personalWebsite.trim() || null,
      social_links,
      important_dates: importantDates.filter((d) => d.label.trim() && d.date.trim()),
      tags,
      custom_fields: customFields.filter((f) => f.label.trim()),
      notes: notes.trim() || null,
      group_ids: selectedGroupIds,
      is_favorite: isFavorite,
      ...(editPerson
        ? {}
        : {
            network_id: networkId || null,
            node_position_x: initialPosition?.x ?? 180,
            node_position_y: initialPosition?.y ?? 160,
          }),
    };

    try {
      let saved = editPerson
        ? await apiFetch<Person>(`/api/people/${editPerson.id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          })
        : await apiFetch<Person>("/api/people", {
            method: "POST",
            body: JSON.stringify(payload),
          });

      if (photoFile) {
        const fd = new FormData();
        fd.append("file", photoFile);
        saved = await apiFetch<Person>(`/api/people/${saved.id}/photo`, {
          method: "POST",
          body: fd,
        });
      }

      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save contact");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-main)]">
              {editPerson ? `Edit ${editPerson.name}` : "Add Person"}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Store personal details, relationship tags, and custom attributes
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-6 pt-3 border-b border-[var(--border)] flex gap-4 text-sm">
          {[
            { id: "basic", label: "Core Info" },
            { id: "work", label: "Work & Social" },
            { id: "extra", label: "Groups, Dates & Custom" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id as "basic" | "work" | "extra")}
              className={`pb-2.5 font-medium border-b-2 transition-colors ${
                activeSection === tab.id
                  ? "border-[var(--primary)] text-[var(--primary)]"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-[var(--danger)]">
              {error}
            </div>
          )}

          {activeSection === "basic" && (
            <div className="space-y-4">
              {/* Photo Upload Row */}
              <div className="flex items-center gap-4">
                <Avatar name={name || "New"} photoUrl={photoPreview} size="lg" />
                <div>
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium cursor-pointer hover:bg-[var(--bg-muted)] text-[var(--text-main)]">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Profile Photo</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setPhotoFile(f);
                          setPhotoPreview(URL.createObjectURL(f));
                        }
                      }}
                    />
                  </label>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1">
                    Stored privately per account (max 5 MB)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                    Full Name *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter full name"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                    Nickname
                  </label>
                  <input
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Enter nickname"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                    Phone Number
                  </label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Enter phone number"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter email address"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                    Relationship Category
                  </label>
                  <select
                    value={relationshipCategory}
                    onChange={(e) => setRelationshipCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  >
                    {RELATIONSHIP_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                    Location / City
                  </label>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Enter location or city"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                    Birthday
                  </label>
                  <input
                    type="date"
                    value={birthday}
                    onChange={(e) => setBirthday(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                    Gender (Optional)
                  </label>
                  <input
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    placeholder="Enter gender (optional)"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Address
                </label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Enter address"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>

              {/* Social Media Links */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-[var(--text-muted)]">
                    Social Media Links
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setSocialLinksList((prev) => [
                        ...prev,
                        { platform: "Instagram", url: "" },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Social Link
                  </button>
                </div>
                {socialLinksList.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-main)] px-3 py-2 rounded-lg border border-dashed border-[var(--border)]">
                    Add Instagram, LinkedIn, GitHub, X/Twitter, or any social profile link.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {socialLinksList.map((item, idx) => (
                      <div key={idx} className="flex gap-2">
                        <input
                          list="social-platform-presets"
                          value={item.platform}
                          onChange={(e) => {
                            const next = [...socialLinksList];
                            next[idx] = { ...next[idx], platform: e.target.value };
                            setSocialLinksList(next);
                          }}
                          placeholder="Platform (e.g. Instagram)"
                          className="w-36 sm:w-44 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-xs text-[var(--text-main)]"
                        />
                        <input
                          value={item.url}
                          onChange={(e) => {
                            const next = [...socialLinksList];
                            next[idx] = { ...next[idx], url: e.target.value };
                            setSocialLinksList(next);
                          }}
                          placeholder="https://... or @username"
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-xs text-[var(--text-main)]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSocialLinksList((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)]"
                          title="Remove link"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <datalist id="social-platform-presets">
                  <option value="Instagram" />
                  <option value="LinkedIn" />
                  <option value="GitHub" />
                  <option value="Twitter / X" />
                  <option value="Facebook" />
                  <option value="YouTube" />
                  <option value="WhatsApp" />
                  <option value="Discord" />
                  <option value="Snapchat" />
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Personal Notes
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="How you met, shared interests, gift ideas..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>
            </div>
          )}

          {activeSection === "work" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Company / Organization
                </label>
                <input
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Enter company or organization"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Job Title
                </label>
                <input
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Enter job title"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Education
                </label>
                <input
                  value={education}
                  onChange={(e) => setEducation(e.target.value)}
                  placeholder="Enter education"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Personal Website
                </label>
                <input
                  value={personalWebsite}
                  onChange={(e) => setPersonalWebsite(e.target.value)}
                  placeholder="Enter personal website URL"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)]"
                />
              </div>
            </div>
          )}

          {activeSection === "extra" && (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <input
                  id="fav-toggle"
                  type="checkbox"
                  checked={isFavorite}
                  onChange={(e) => setIsFavorite(e.target.checked)}
                  className="w-4 h-4 accent-[var(--primary)]"
                />
                <label htmlFor="fav-toggle" className="text-sm font-medium text-[var(--text-main)]">
                  Mark as Favorite contact
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-2">
                  Groups (select multiple)
                </label>
                <div className="flex flex-wrap gap-2">
                  {groups.map((g) => {
                    const selected = selectedGroupIds.includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => toggleGroup(g.id)}
                        style={{
                          borderColor: selected ? g.color : undefined,
                          backgroundColor: selected ? `${g.color}1F` : undefined,
                          color: selected ? g.color : undefined,
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                          selected
                            ? "font-semibold"
                            : "border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
                        }`}
                      >
                        {g.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="Enter tags (comma-separated)"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)]"
                />
              </div>

              {/* Important Dates */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-[var(--text-muted)]">
                    Important Dates
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setImportantDates((prev) => [...prev, { label: "", date: "" }])
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Date
                  </button>
                </div>
                <div className="space-y-2">
                  {importantDates.map((d, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        value={d.label}
                        onChange={(e) => {
                          const next = [...importantDates];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setImportantDates(next);
                        }}
                        placeholder="Anniversary / Graduation"
                        className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-xs text-[var(--text-main)]"
                      />
                      <input
                        type="date"
                        value={d.date}
                        onChange={(e) => {
                          const next = [...importantDates];
                          next[idx] = { ...next[idx], date: e.target.value };
                          setImportantDates(next);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-xs text-[var(--text-main)]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setImportantDates((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom Fields */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-[var(--text-muted)]">
                    Custom Fields
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomFields((prev) => [...prev, { label: "", value: "" }])
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Field
                  </button>
                </div>
                <div className="space-y-2">
                  {customFields.map((f, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        value={f.label}
                        onChange={(e) => {
                          const next = [...customFields];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setCustomFields(next);
                        }}
                        placeholder="Field name (e.g. Favorite Coffee)"
                        className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-xs text-[var(--text-main)]"
                      />
                      <input
                        value={f.value}
                        onChange={(e) => {
                          const next = [...customFields];
                          next[idx] = { ...next[idx], value: e.target.value };
                          setCustomFields(next);
                        }}
                        placeholder="Value"
                        className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-xs text-[var(--text-main)]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setCustomFields((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-[var(--border)] flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--text-main)] hover:bg-[var(--bg-muted)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-sm font-medium disabled:opacity-60"
            >
              {saving ? "Saving..." : editPerson ? "Save Changes" : "Create Person"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
