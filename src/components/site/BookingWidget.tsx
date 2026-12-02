import { useEffect, useMemo, useState } from "react";

import {
  BUDGET_OPTIONS,
  ENGAGEMENT_OPTIONS,
  SOURCE_OPTIONS,
  TIMELINE_OPTIONS,
  formatDayLabel,
  formatRange,
  type SlotOption,
  type SlotStatus,
} from "@/lib/booking";
import { track } from "@/lib/analytics";
import { bookConsultation, getAvailability, type AvailabilityResult } from "@/lib/booking.server";
import { MAILTO, SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

type Choice = { date: string; hour: number };

const EMPTY_FIELDS = {
  name: "",
  email: "",
  company: "",
  role: "",
  phone: "",
  country: "",
  engagement: "",
  budget: "",
  timeline: "",
  source: "",
  notes: "",
  links: "",
  consent: false,
  website: "",
};

type Fields = typeof EMPTY_FIELDS;

const INPUT_CLASS =
  "w-full border border-[color:var(--input)] bg-[color:var(--card)] px-3 py-2.5 text-sm outline-none focus:border-[color:var(--gold)]";

export function BookingWidget() {
  const [availability, setAvailability] = useState<AvailabilityResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    reference: string;
    date: string;
    hour: number;
    email: string;
    studioNotified: boolean;
  } | null>(null);

  const [fields, setFields] = useState<Fields>(EMPTY_FIELDS);

  const load = useMemo(
    () => async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await getAvailability();
        setAvailability(data);
      } catch {
        setLoadError("The calendar could not load. Please refresh, or email the studio directly.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const days = availability?.days ?? [];
  const openCount =
    availability?.days.reduce(
      (total, day) => total + day.slots.filter((slot) => slot.status === "open").length,
      0,
    ) ?? 0;

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) =>
    setFields((current) => ({ ...current, [key]: value }));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!choice) {
      setFormError("Choose an available time first.");
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const result = await bookConsultation({
        data: {
          date: choice.date,
          hour: choice.hour,
          name: fields.name,
          email: fields.email,
          company: fields.company || undefined,
          role: fields.role || undefined,
          phone: fields.phone || undefined,
          country: fields.country || undefined,
          engagement: fields.engagement,
          budget: fields.budget || undefined,
          timeline: fields.timeline,
          source: fields.source || undefined,
          notes: fields.notes,
          links: fields.links || undefined,
          consent: fields.consent,
          website: fields.website,
        },
      });

      if (!result.ok) {
        const messages: Record<string, string> = {
          "slot-taken":
            "That time was taken while you were filling in the form. Please choose another slot.",
          "name-required": "Please give your name.",
          "email-invalid": "Please check your email address.",
          "engagement-required": "Please choose the kind of work this is.",
          "timeline-required": "Please tell us roughly when you would like to start.",
          "notes-required":
            "Please add a few sentences about what you would like to discuss (at least 20 characters).",
          "consent-required": "Please agree to the privacy notice so we can store your booking.",
          "slot-unavailable": "That time is no longer available. Please pick another slot.",
          "rate-limited": `Too many requests from this connection. Please wait a few minutes, or email the studio at ${SITE.email}.`,
          rejected: "The booking could not be accepted. Please try again or email the studio.",
        };
        setFormError(messages[result.error] ?? "Something went wrong. Please try again.");
        if (result.error === "slot-taken") {
          setChoice(null);
          void load();
        }
        return;
      }

      track("contact_form_submit", {
        form: "consultation_booking",
        appointment_date: result.date,
        appointment_hour: result.hour,
        format: result.format,
      });
      track("appointment_booked", {
        appointment_date: result.date,
        appointment_hour: result.hour,
        format: result.format,
      });

      setConfirmation(result);
      setChoice(null);
      setFields(EMPTY_FIELDS);
      void load();
    } catch {
      setFormError("The booking could not be sent. Please try again, or email the studio.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmation) {
    return (
      <div
        role="status"
        className="border border-[color:var(--rule-strong)] bg-[color:var(--card)] p-8 lg:p-10"
      >
        <p className="label-mono text-[color:var(--gold-text)]">Request received</p>
        <h3 className="mt-4 font-serif text-3xl">Your request is with the studio.</h3>
        <dl className="mt-6 space-y-3 border-t border-[color:var(--rule)] pt-6 text-sm">
          <div className="flex flex-wrap justify-between gap-3">
            <dt className="text-muted-foreground">When</dt>
            <dd className="text-right">
              {formatDayLabel(confirmation.date)}, {formatRange(confirmation.hour)} SAST
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-3">
            <dt className="text-muted-foreground">Format</dt>
            <dd>Video call</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-3">
            <dt className="text-muted-foreground">Reference</dt>
            <dd className="font-mono text-xs">{confirmation.reference}</dd>
          </div>
        </dl>
        <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
          The time is now held for you. The studio confirms every appointment by email to{" "}
          <span className="text-foreground">{confirmation.email}</span> within one business day, and
          sends the video call link with the confirmation. If you have not heard back by then, write
          to{" "}
          <a href={MAILTO} className="link-underline hover:link-underline-hover">
            {SITE.email}
          </a>{" "}
          and we will confirm the time directly. The video call link reaches you once the time is
          confirmed.
        </p>
        <button type="button" onClick={() => setConfirmation(null)} className="lux-btn-ghost mt-8">
          Book another consultation
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
      {/* ------------------------------------------------------- the calendar */}
      <div className="lg:col-span-7">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="font-serif text-2xl md:text-3xl">Choose a time</h3>
          <p className="label-mono text-muted-foreground">
            {loading ? "Loading calendar" : `${openCount} open slots`}
          </p>
        </div>
        <p className="mt-3 max-w-[58ch] text-sm leading-relaxed text-muted-foreground">
          One-hour video consultations, Monday to Friday between 12:00 and 16:00 South African time.
          Slots already taken are shown in grey; we never display who booked them.
        </p>

        {loadError && (
          <p className="mt-6 border-l-2 border-[color:var(--destructive)] bg-[color:var(--secondary)] px-4 py-3 text-sm">
            {loadError}
          </p>
        )}

        <div className="mt-8 divide-y divide-[color:var(--rule)] border-y border-[color:var(--rule)]">
          {loading && !availability ? (
            <div className="py-10 text-sm text-muted-foreground">Loading available times…</div>
          ) : availability && openCount === 0 ? (
            <div className="py-10">
              <p className="text-sm">Every published time is taken for the next six weeks.</p>
              <p className="mt-3 max-w-[58ch] text-sm leading-relaxed text-muted-foreground">
                Email{" "}
                <a
                  href={MAILTO}
                  className="link-underline hover:link-underline-hover text-foreground"
                >
                  {SITE.email}
                </a>{" "}
                with the times that suit you and the studio will arrange one outside the calendar.
              </p>
            </div>
          ) : (
            days.map(({ date, slots }) => (
              <div key={date} className="grid gap-3 py-5 md:grid-cols-12 md:items-center">
                <p className="md:col-span-4">
                  <span className="text-sm">{formatDayLabel(date)}</span>
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:col-span-8">
                  {slots.map((slot) => (
                    <SlotButton
                      key={slot.hour}
                      date={date}
                      hour={slot.hour}
                      status={slot.status}
                      selected={choice?.date === date && choice?.hour === slot.hour}
                      onSelect={() => {
                        setChoice({ date, hour: slot.hour });
                        setFormError(null);
                      }}
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ----------------------------------------------------------- the form */}
      <div className="lg:col-span-5">
        <form
          onSubmit={submit}
          className="border border-[color:var(--rule)] p-7 lg:sticky lg:top-28 lg:p-8"
        >
          <h3 className="font-serif text-2xl">Your details</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            {choice
              ? `${formatDayLabel(choice.date)} · ${formatRange(choice.hour)} SAST`
              : "Select a time on the left to continue."}
          </p>
          <p className="mt-3 border-l-2 border-[color:var(--gold)] pl-3 text-xs leading-relaxed text-muted-foreground">
            Every consultation is held by video call. The meeting link reaches you with the
            confirmation.
          </p>

          <div className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" required>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={fields.name}
                  onChange={(event) => set("name", event.target.value)}
                  className={INPUT_CLASS}
                />
              </Field>

              <Field label="Work email" required>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={fields.email}
                  onChange={(event) => set("email", event.target.value)}
                  className={INPUT_CLASS}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Company">
                <input
                  type="text"
                  autoComplete="organization"
                  value={fields.company}
                  onChange={(event) => set("company", event.target.value)}
                  className={INPUT_CLASS}
                />
              </Field>

              <Field label="Role">
                <input
                  type="text"
                  autoComplete="organization-title"
                  value={fields.role}
                  onChange={(event) => set("role", event.target.value)}
                  className={INPUT_CLASS}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Telephone">
                <input
                  type="tel"
                  autoComplete="tel"
                  value={fields.phone}
                  onChange={(event) => set("phone", event.target.value)}
                  className={INPUT_CLASS}
                />
              </Field>

              <Field label="Country or time zone">
                <input
                  type="text"
                  autoComplete="country-name"
                  placeholder="South Africa (SAST)"
                  value={fields.country}
                  onChange={(event) => set("country", event.target.value)}
                  className={INPUT_CLASS}
                />
              </Field>
            </div>

            <Field label="What kind of work is this?" required>
              <select
                required
                value={fields.engagement}
                onChange={(event) => set("engagement", event.target.value)}
                className={INPUT_CLASS}
              >
                <option value="" disabled>
                  Choose one
                </option>
                {ENGAGEMENT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Budget in mind">
                <select
                  value={fields.budget}
                  onChange={(event) => set("budget", event.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Prefer not to say</option>
                  {BUDGET_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="When would you start?" required>
                <select
                  required
                  value={fields.timeline}
                  onChange={(event) => set("timeline", event.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="" disabled>
                    Choose one
                  </option>
                  {TIMELINE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <SelectField
              label="How did you hear about us?"
              value={fields.source}
              onChange={(value) => set("source", value)}
              options={SOURCE_OPTIONS}
              placeholder="Rather not say"
            />

            <Field label="What would you like to discuss?" required>
              <textarea
                rows={5}
                required
                minLength={20}
                value={fields.notes}
                onChange={(event) => set("notes", event.target.value)}
                placeholder="The business, what the site or system has to do, who uses it, and anything that is already in place."
                className={INPUT_CLASS}
              />
            </Field>

            <Field label="Links">
              <textarea
                rows={2}
                value={fields.links}
                onChange={(event) => set("links", event.target.value)}
                placeholder="Current website, a deck, or a repository — one per line."
                className={INPUT_CLASS}
              />
            </Field>

            <label className="flex items-start gap-3 text-xs leading-relaxed text-muted-foreground">
              <input
                type="checkbox"
                required
                checked={fields.consent}
                onChange={(event) => set("consent", event.target.checked)}
                className="mt-0.5 accent-[color:var(--gold)]"
              />
              <span>
                I agree that Obsidian Labs Software may store these details to arrange and confirm
                this appointment, as described in the{" "}
                <a href="/privacy" className="link-underline hover:link-underline-hover">
                  privacy policy
                </a>
                .
              </span>
            </label>

            <div aria-hidden className="hidden">
              <label>
                Website
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={fields.website}
                  onChange={(event) => set("website", event.target.value)}
                />
              </label>
            </div>
          </div>

          {formError && (
            <p
              role="alert"
              className="mt-5 border-l-2 border-[color:var(--destructive)] pl-3 text-sm"
            >
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !choice}
            className="lux-btn mt-6 w-full disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Sending…" : "Request this time"}
          </button>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            The studio is notified straight away and confirms every appointment by email.
          </p>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="label-mono text-muted-foreground">
        {label}
        {required ? <span className="text-[color:var(--gold-text)]"> *</span> : null}
      </span>
      <span className="mt-1.5 block">{children}</span>
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SlotOption[];
  placeholder: string;
}) {
  return (
    <Field label={label}>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={INPUT_CLASS}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function SlotButton({
  date,
  hour,
  status,
  selected,
  onSelect,
}: {
  date: string;
  hour: number;
  status: SlotStatus;
  selected: boolean;
  onSelect: () => void;
}) {
  const booked = status === "booked";

  return (
    <button
      type="button"
      disabled={booked}
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={
        booked
          ? `${formatRange(hour)} on ${formatDayLabel(date)} is already booked`
          : `${formatRange(hour)} on ${formatDayLabel(date)} — available`
      }
      className={cn(
        "border px-2 py-2.5 text-xs transition-colors duration-200",
        booked &&
          "cursor-not-allowed border-[color:var(--rule)] bg-[#dcd6c8] text-[#6c6558] line-through",
        !booked &&
          !selected &&
          "border-[color:var(--rule-strong)] bg-[color:var(--card)] text-foreground hover:border-[color:var(--gold)] hover:bg-[color:var(--secondary)]",
        selected && "border-[color:var(--gold)] bg-[color:var(--gold)] text-[#0b0b0c]",
      )}
    >
      {formatRange(hour)}
      <span className="mt-1 block text-[0.5625rem] tracking-[0.14em] uppercase">
        {booked ? "Booked" : selected ? "Selected" : "Available"}
      </span>
    </button>
  );
}
