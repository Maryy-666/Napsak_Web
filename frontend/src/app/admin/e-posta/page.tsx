"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Mail, RefreshCw, Send, Users, Paperclip, Inbox, History } from "lucide-react";

type User = {
  id: number;
  name: string | null;
  email: string;
  role: string;
};

export default function AdminEmailPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [externalEmails, setExternalEmails] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [tab, setTab] = useState<"compose" | "history" | "inbox">("compose");
  const [history, setHistory] = useState<any[]>([]);
  const [inbox, setInbox] = useState<any[]>([]);
  const [activeEmail, setActiveEmail] = useState<any | null>(null);
  const [loadingRecords, setLoadingRecords] = useState(false);

  const loadUsers = async () => {
    setLoadingUsers(true);
    setError("");
    try {
      const response = await fetch("/api/users", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Kullanıcı listesi alınamadı.");
      setUsers(Array.isArray(data) ? data : Array.isArray(data.data) ? data.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kullanıcı listesi alınamadı.");
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

 
  const loadRecords = async () => {
    setLoadingRecords(true);
    try {
      const [sentResponse, inboxResponse] = await Promise.all([
        fetch("/api/admin-email?view=history", { cache: "no-store" }),
        fetch("/api/admin-email?view=inbox", { cache: "no-store" }),
      ]);
      const sentData = await sentResponse.json().catch(() => []);
      const inboxData = await inboxResponse.json().catch(() => []);
      if (sentResponse.ok) setHistory(Array.isArray(sentData) ? sentData : []);
      if (inboxResponse.ok) setInbox(Array.isArray(inboxData) ? inboxData : []);
    } finally {
      setLoadingRecords(false);
    }
  };

  const markRead = async (id: number) => {
    const response = await fetch(`/api/admin-email/inbox/${id}/read`, { method: "PATCH" });
    if (response.ok) {
      setInbox((items) => items.map((item) => item.id === id ? { ...item, isRead: true } : item));
      setActiveEmail((item: any) => item?.id === id ? { ...item, isRead: true } : item);
    }
  };

  const selectedUsers = useMemo(
    () => users.filter((user) => selected.includes(user.id)),
    [users, selected]
  );

  const parsedExternal = useMemo(
    () => externalEmails.split(/[\s,;]+/).map((email) => email.trim()).filter(Boolean),
    [externalEmails]
  );

  const recipientCount = useMemo(
    () => new Set([...selectedUsers.map((user) => user.email.toLowerCase()), ...parsedExternal.map((email) => email.toLowerCase())]).size,
    [selectedUsers, parsedExternal]
  );

  const toggleUser = (id: number) => {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };

  const sendEmail = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");

    const recipients = [...selectedUsers.map((user) => user.email), ...parsedExternal];
    if (recipients.length === 0) {
      setError("Önce kurum içinden en az bir kişi seç veya dış alıcı e-posta adresi gir.");
      return;
    }

    setSending(true);
    try {
      const encodedAttachments = await Promise.all(attachments.map((file) => new Promise<{ filename: string; content: string }>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ filename: file.name, content: String(reader.result).split(",")[1] || "" });
        reader.onerror = () => reject(new Error("Ek dosya okunamadı."));
        reader.readAsDataURL(file);
      })));
      const response = await fetch("/api/admin-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipients, subject, message, attachments: encodedAttachments }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "E-posta gönderilemedi.");
      setNotice(data.message || "Gönderim tamamlandı.");
      if (Array.isArray(data.failed) && data.failed.length > 0) {
        setError("Gönderilemeyen adresler: " + data.failed.join(", "));
      } else {
        setSubject("");
        setMessage("");
        setSelected([]);
        setExternalEmails("");
        setAttachments([]);
        await loadRecords();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "E-posta gönderilirken hata oluştu.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0A5C3A]/10 text-[#0A5C3A] flex items-center justify-center">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-headings">E-posta Gönderimi</h1>
            <p className="text-xs opacity-70 mt-1">Kurum içindeki kullanıcılara ve kurum dışındaki kişilere e-posta gönderin.</p>
          </div>
        </div>
        <button type="button" onClick={loadUsers} disabled={loadingUsers} className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-2 disabled:opacity-60">
          <RefreshCw className={`w-4 h-4 ${loadingUsers ? "animate-spin" : ""}`} /> Listeyi yenile
        </button>
      </div>

      {error && <div role="alert" className="p-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm">{error}</div>}
      {notice && <div role="status" className="p-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-sm flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" />{notice}</div>}

      <div className="flex flex-wrap gap-2">
        {([{id:"compose",label:"E-posta yaz",icon:Send},{id:"history",label:"Gönderim geçmişi",icon:History},{id:"inbox",label:"Gelen kutusu",icon:Inbox}] as const).map((item) => (
          <button key={item.id} type="button" onClick={() => { setTab(item.id); setActiveEmail(null); if (item.id !== "compose") loadRecords(); }} className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 border ${tab === item.id ? "bg-[#0A5C3A] text-white border-[#0A5C3A]" : "border-slate-200 dark:border-slate-700"}`}>
            <item.icon className="w-4 h-4" />{item.label}
          </button>
        ))}
      </div>

      {tab === "history" && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1623] p-5 space-y-3">
          <div className="flex justify-between items-center"><h2 className="font-bold">Gönderim geçmişi</h2><button type="button" onClick={loadRecords} className="text-xs text-[#0A5C3A]">Yenile</button></div>
          {loadingRecords ? <p className="text-sm text-slate-500">Yükleniyor...</p> : history.length === 0 ? <p className="text-sm text-slate-500">Henüz gönderim kaydı yok.</p> : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">{history.map((item) => <div key={item.id} className="py-3 flex flex-wrap gap-3 justify-between"><div className="min-w-0"><p className="font-semibold text-sm">{item.subject}</p><p className="text-xs text-slate-500">{item.recipient}</p><p className="text-xs text-slate-500 mt-1">{new Date(item.sentAt).toLocaleString("tr-TR")}</p></div><span className={`text-xs font-semibold ${item.status === "sent" ? "text-emerald-600" : "text-red-600"}`}>{item.status === "sent" ? "Gönderildi" : "Başarısız"}</span></div>)}</div>
          )}
        </section>
      )}

      {tab === "inbox" && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1623] p-5 space-y-4">
          <div className="flex justify-between items-center"><h2 className="font-bold">Gelen kutusu</h2><button type="button" onClick={loadRecords} className="text-xs text-[#0A5C3A]">Yenile</button></div>
          {activeEmail ? (
            <div className="space-y-3"><button type="button" onClick={() => setActiveEmail(null)} className="text-xs text-[#0A5C3A]">← Gelen kutusuna dön</button><h3 className="font-bold">{activeEmail.subject || "(Konu yok)"}</h3><button type="button" onClick={() => { setExternalEmails(activeEmail.fromAddress); setSubject((activeEmail.subject || "").toLowerCase().startsWith("re:") ? activeEmail.subject : "Re: " + (activeEmail.subject || "")); setMessage(""); setActiveEmail(null); setTab("compose"); }} className="px-3 py-2 rounded-lg bg-[#0A5C3A] text-white text-xs font-bold">Yanıtla</button><p className="text-xs text-slate-500">Kimden: {activeEmail.fromAddress} · {new Date(activeEmail.receivedAt).toLocaleString("tr-TR")}</p><div className="rounded-xl bg-slate-50 dark:bg-[#141C2E] p-4 text-sm whitespace-pre-wrap">{activeEmail.textBody || "Metin içeriği bulunmuyor."}</div>{Array.isArray(activeEmail.attachments) && activeEmail.attachments.length > 0 && <p className="text-xs text-slate-500">Ekler: {activeEmail.attachments.map((a: any) => a.filename).filter(Boolean).join(", ")}</p>}</div>
          ) : loadingRecords ? <p className="text-sm text-slate-500">Yükleniyor...</p> : inbox.length === 0 ? <p className="text-sm text-slate-500">Henüz gelen e-posta yok. Gelen e-postalar için Resend alıcı adresi ve webhook ayarı tamamlanmalı.</p> : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">{inbox.map((item) => <button type="button" key={item.id} onClick={() => { setActiveEmail(item); if (!item.isRead) markRead(item.id); }} className="w-full text-left py-3 flex items-center gap-3"><span className={`w-2 h-2 rounded-full ${item.isRead ? "bg-slate-300" : "bg-[#0A5C3A]"}`} /><span className="min-w-0 flex-1"><span className="block font-semibold text-sm truncate">{item.subject || "(Konu yok)"}</span><span className="block text-xs text-slate-500 truncate">{item.fromAddress}</span></span><span className="text-[11px] text-slate-500">{new Date(item.receivedAt).toLocaleDateString("tr-TR")}</span></button>)}</div>
          )}
        </section>
      )}

      {tab === "compose" && <form onSubmit={sendEmail} className="grid grid-cols-1 xl:grid-cols-[1.05fr_1fr] gap-6">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1623] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#0A5C3A]" />
            <div>
              <h2 className="font-bold">Kurum içi alıcılar</h2>
              <p className="text-xs text-slate-500 mt-0.5">Kayıtlı kullanıcılar arasından seçim yap.</p>
            </div>
          </div>
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">{selected.length} kişi seçildi · {users.length} kayıtlı kullanıcı</span>
              <button type="button" onClick={() => setSelected(selected.length === users.length ? [] : users.map((user) => user.id))} className="text-xs font-bold text-[#0A5C3A] hover:underline">
                {selected.length === users.length && users.length > 0 ? "Seçimi kaldır" : "Tümünü seç"}
              </button>
            </div>
            {loadingUsers ? (
              <p className="py-8 text-center text-sm text-slate-500">Kullanıcılar yükleniyor...</p>
            ) : users.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Kayıtlı kullanıcı bulunamadı.</p>
            ) : (
              <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((user) => (
                  <label key={user.id} className="flex items-center gap-3 py-3 cursor-pointer">
                    <input type="checkbox" checked={selected.includes(user.id)} onChange={() => toggleUser(user.id)} className="h-4 w-4 accent-[#0A5C3A]" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold truncate">{user.name || "İsimsiz kullanıcı"}</span>
                      <span className="block text-xs text-slate-500 truncate">{user.email}</span>
                    </span>
                    <span className="text-[10px] rounded-md px-2 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{user.role === "ADMIN" ? "Yönetici" : "Üye / kullanıcı"}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </section>

        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1623] p-5 space-y-3">
            <h2 className="font-bold">Kurum dışı alıcılar</h2>
            <p className="text-xs text-slate-500">Kayıtlı olmayan kişilerin e-posta adreslerini virgül, noktalı virgül veya satırla ayırarak ekleyebilirsin.</p>
            <textarea value={externalEmails} onChange={(event) => setExternalEmails(event.target.value)} rows={4} placeholder="ornek@kurum.com, kisi@gmail.com" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#141C2E] p-3 text-sm outline-none focus:border-[#0A5C3A]" />
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1623] p-5 space-y-4">
            <h2 className="font-bold">E-posta içeriği</h2>
            <div className="space-y-1.5">
              <label htmlFor="email-subject" className="text-xs font-semibold">Konu</label>
              <input id="email-subject" required maxLength={180} value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="E-posta konusu" className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#141C2E] px-3 text-sm outline-none focus:border-[#0A5C3A]" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="email-message" className="text-xs font-semibold">Mesaj</label>
              <textarea id="email-message" required maxLength={10000} rows={8} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Göndermek istediğin mesajı yaz..." className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#141C2E] p-3 text-sm outline-none focus:border-[#0A5C3A]" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold flex items-center gap-2"><Paperclip className="w-4 h-4" /> Ek dosyalar (toplam en fazla 5 MB)</label>
              <input type="file" multiple onChange={(event) => setAttachments(Array.from(event.target.files || []))} className="block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold" />
              {attachments.length > 0 && <p className="text-xs text-slate-500">{attachments.map((file) => file.name).join(", ")}</p>}
            </div>
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-500">{recipientCount} benzersiz alıcı</span>
              <button type="submit" disabled={sending || recipientCount === 0} className="px-5 py-3 rounded-xl bg-[#0A5C3A] hover:bg-[#084A2F] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
                <Send className="w-4 h-4" /> {sending ? "Gönderiliyor..." : "E-postaları gönder"}
              </button>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">Alıcılara e-postalar ayrı ayrı gönderilir; diğer alıcıların adresleri görünmez. Gönderim için e-posta servisinin sunucu ayarları tamamlanmış olmalıdır.</p>
          </section>
        </div>
      </form>}
    </div>
  );
}
