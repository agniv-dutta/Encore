import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/Dialog";
import { Field } from "@/components/Field";
import { ApiError, type EventRead, type EventUpdate } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import {
  eventFormSchema,
  fromLocalDatetimeInputValue,
  toLocalDatetimeInputValue,
  type EventFormValues,
} from "./eventFormSchema";
import {
  useAddSeats,
  useAdminEventsList,
  useCreateEvent,
  useDeleteEvent,
  useUpdateEvent,
} from "./useAdminEvents";

const INPUT_CLASS =
  "focus-ring-paper min-h-[44px] w-full border-2 border-paper/60 bg-stage px-3 py-2 font-mono text-sm text-paper";

export function StageDoorPage() {
  const { data, isLoading, isError, refetch } = useAdminEventsList();
  const createMutation = useCreateEvent();
  const updateMutation = useUpdateEvent();
  const addSeatsMutation = useAddSeats();
  const deleteMutation = useDeleteEvent();

  const [editing, setEditing] = useState<EventRead | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<EventRead | null>(null);
  const [deleteCodeInput, setDeleteCodeInput] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [customSeats, setCustomSeats] = useState<Record<number, string>>({});
  const [createError, setCreateError] = useState<string | null>(null);

  const createForm = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema) as Resolver<EventFormValues>,
    defaultValues: {
      code: "",
      name: "",
      venue: "",
      category: "concert",
      starts_at: "",
      ticket_price: "",
      total_seats: 50,
    },
  });

  const editForm = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema) as Resolver<EventFormValues>,
  });

  function openEdit(event: EventRead) {
    setEditError(null);
    setEditing(event);
    editForm.reset({
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      starts_at: toLocalDatetimeInputValue(event.starts_at),
      ticket_price: event.ticket_price,
      total_seats: event.total_seats,
    });
  }

  async function onCreateSubmit(values: EventFormValues) {
    setCreateError(null);
    try {
      await createMutation.mutateAsync({
        code: values.code.trim().toUpperCase(),
        name: values.name.trim(),
        venue: values.venue.trim(),
        category: values.category,
        starts_at: fromLocalDatetimeInputValue(values.starts_at),
        ticket_price: values.ticket_price,
        total_seats: values.total_seats,
      });
      createForm.reset();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          createForm.setError("code", { message: "Code already used by another bill" });
          return;
        }
        setCreateError(err.message);
        return;
      }
      setCreateError("Could not pin up bill.");
    }
  }

  async function onEditSubmit(values: EventFormValues) {
    if (!editing) {
      return;
    }
    setEditError(null);
    const diff: EventUpdate = {};
    const normCode = values.code.trim().toUpperCase();
    if (normCode !== editing.code) diff.code = normCode;
    if (values.name.trim() !== editing.name) diff.name = values.name.trim();
    if (values.venue.trim() !== editing.venue) diff.venue = values.venue.trim();
    if (values.category !== editing.category) diff.category = values.category;
    const nextIso = fromLocalDatetimeInputValue(values.starts_at);
    if (nextIso !== new Date(editing.starts_at).toISOString()) diff.starts_at = nextIso;
    if (values.ticket_price !== editing.ticket_price) diff.ticket_price = values.ticket_price;
    if (values.total_seats !== editing.total_seats) diff.total_seats = values.total_seats;

    try {
      await updateMutation.mutateAsync({ id: editing.id, payload: diff });
      setEditing(null);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409 && err.message.toLowerCase().includes("code")) {
          editForm.setError("code", { message: "Code already used by another bill" });
          return;
        }
        setEditError(err.message);
        return;
      }
      setEditError("Could not update bill.");
    }
  }

  async function handleConfirmDelete() {
    if (!deleting || deleteCodeInput.trim().toUpperCase() !== deleting.code) {
      return;
    }
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deleting.id);
      setDeleting(null);
      setDeleteCodeInput("");
    } catch (err) {
      if (err instanceof ApiError) {
        setDeleteError(err.message);
      } else {
        setDeleteError("Could not tear down bill.");
      }
    }
  }

  const events = data?.items ?? [];

  return (
    <section
      aria-label="Stage Door"
      className="space-y-8 border-4 border-ink bg-stage p-5 font-mono text-paper sm:p-8"
    >
      <header className="border-b-2 border-paper/40 pb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mustard">
          Backstage Run-Sheet
        </p>
        <h2 className="mt-1 font-display text-5xl uppercase tracking-tight text-paper">
          Stage Door
        </h2>
      </header>

      <section aria-label="Pin up a new bill" className="space-y-4 border-2 border-paper/30 p-4">
        <h3 className="font-display text-3xl uppercase text-paper">Pin up a new bill</h3>
        {createError ? (
          <p role="alert" className="border border-vermilion bg-vermilion/20 px-3 py-2 text-xs">
            {createError}
          </p>
        ) : null}

        <form
          noValidate
          onSubmit={(e) => {
            void createForm.handleSubmit(onCreateSubmit)(e);
          }}
          className="grid gap-4 [--field-error:var(--mustard)] sm:grid-cols-2 lg:grid-cols-4"
        >
          <Field label="Code" error={createForm.formState.errors.code?.message}>
            <input type="text" className={INPUT_CLASS} {...createForm.register("code")} />
          </Field>
          <Field label="Name" error={createForm.formState.errors.name?.message}>
            <input type="text" className={INPUT_CLASS} {...createForm.register("name")} />
          </Field>
          <Field label="Venue" error={createForm.formState.errors.venue?.message}>
            <input type="text" className={INPUT_CLASS} {...createForm.register("venue")} />
          </Field>
          <Field label="Category" error={createForm.formState.errors.category?.message}>
            <select className={INPUT_CLASS} {...createForm.register("category")}>
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
          </Field>
          <Field label="Starts at" error={createForm.formState.errors.starts_at?.message}>
            <input
              type="datetime-local"
              className={INPUT_CLASS}
              {...createForm.register("starts_at")}
            />
          </Field>
          <Field label="Price" error={createForm.formState.errors.ticket_price?.message}>
            <input type="text" className={INPUT_CLASS} {...createForm.register("ticket_price")} />
          </Field>
          <Field label="Total seats" error={createForm.formState.errors.total_seats?.message}>
            <input
              type="number"
              min={1}
              className={INPUT_CLASS}
              {...createForm.register("total_seats")}
            />
          </Field>
          <div className="flex items-end">
            <Button
              type="submit"
              variant="vermilion"
              loading={createMutation.isPending}
              loadingLabel="Pinning…"
              className="w-full"
            >
              Pin up a new bill
            </Button>
          </div>
        </form>
      </section>

      {isLoading ? (
        <p role="status" className="font-serif text-lg italic">The clerk is counting the run-sheet&#8230;</p>
      ) : isError ? (
        <div role="alert" className="space-y-2 border border-vermilion p-4">
          <p className="text-sm">The clerk lost the run-sheet. Let&apos;s fetch it again.</p>
          <Button variant="vermilion" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table aria-label="Run-sheet events" className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-paper/50 uppercase tracking-wider text-mustard">
                <th scope="col" className="py-2 pr-3">Code</th>
                <th scope="col" className="py-2 pr-3">Name</th>
                <th scope="col" className="py-2 pr-3">Venue</th>
                <th scope="col" className="py-2 pr-3">Category</th>
                <th scope="col" className="py-2 pr-3">Starts</th>
                <th scope="col" className="py-2 pr-3">Price</th>
                <th scope="col" className="py-2 pr-3">Seats</th>
                <th scope="col" className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <tr key={ev.id} className="border-b border-paper/20 align-top">
                  <td className="py-3 pr-3 font-semibold">{ev.code}</td>
                  <td className="py-3 pr-3">{ev.name}</td>
                  <td className="py-3 pr-3">{ev.venue}</td>
                  <td className="py-3 pr-3 uppercase">{ev.category}</td>
                  <td className="py-3 pr-3">
                    {format(new Date(ev.starts_at), "dd MMM yyyy HH:mm")}
                  </td>
                  <td className="py-3 pr-3">{formatPrice(ev.ticket_price)}</td>
                  <td className="py-3 pr-3">
                    {ev.seats_available} / {ev.total_seats}
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(ev)}
                        className="focus-ring-paper border border-paper/60 px-2 py-1 uppercase hover:bg-paper/10"
                      >
                        Edit
                      </button>
                      {[10, 25, 50].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() =>
                            void addSeatsMutation.mutateAsync({ id: ev.id, payload: { seats: amt } })
                          }
                          className="focus-ring-paper border border-paper/60 px-2 py-1 uppercase hover:bg-paper/10"
                        >
                          +{amt}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={1}
                        aria-label={`Custom seats for ${ev.code}`}
                        value={customSeats[ev.id] ?? ""}
                        onChange={(e) =>
                          setCustomSeats((prev) => ({ ...prev, [ev.id]: e.target.value }))
                        }
                        className="w-14 border border-paper/60 bg-stage px-1.5 py-1 text-paper"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const qty = Number(customSeats[ev.id]);
                          if (Number.isInteger(qty) && qty >= 1) {
                            void addSeatsMutation.mutateAsync({ id: ev.id, payload: { seats: qty } });
                          }
                        }}
                        className="focus-ring-paper border border-paper/60 px-2 py-1 uppercase hover:bg-paper/10"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteCodeInput("");
                          setDeleting(ev);
                        }}
                        className="focus-ring-paper border border-vermilion px-2 py-1 uppercase text-vermilion hover:bg-vermilion/20"
                      >
                        Tear down
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit bill">
        {editError ? (
          <p role="alert" className="mb-3 border-2 border-ink bg-vermilion/20 p-2 font-mono text-xs">
            {editError}
          </p>
        ) : null}
        <form
          noValidate
          onSubmit={(e) => {
            void editForm.handleSubmit(onEditSubmit)(e);
          }}
          className="space-y-3"
        >
          <Field label="Code" error={editForm.formState.errors.code?.message}>
            <input
              type="text"
              className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm"
              {...editForm.register("code")}
            />
          </Field>
          <Field label="Name" error={editForm.formState.errors.name?.message}>
            <input
              type="text"
              className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm"
              {...editForm.register("name")}
            />
          </Field>
          <Field label="Venue" error={editForm.formState.errors.venue?.message}>
            <input
              type="text"
              className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm"
              {...editForm.register("venue")}
            />
          </Field>
          <Field label="Total seats" error={editForm.formState.errors.total_seats?.message}>
            <input
              type="number"
              min={1}
              className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm"
              {...editForm.register("total_seats")}
            />
          </Field>
          <Button
            type="submit"
            variant="ink"
            loading={updateMutation.isPending}
            loadingLabel="Saving…"
            className="w-full"
          >
            Save changes
          </Button>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Tear down bill"
      >
        <div className="space-y-4">
          <p className="text-sm">
            Type <strong>{deleting?.code}</strong> to confirm tearing down this bill.
          </p>
          {deleteError ? (
            <p role="alert" className="border-2 border-ink bg-vermilion/20 p-2 font-mono text-xs">
              {deleteError}
            </p>
          ) : null}
          <Field label="Type event code">
            <input
              type="text"
              value={deleteCodeInput}
              onChange={(e) => setDeleteCodeInput(e.target.value)}
              className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm"
            />
          </Field>
          <Button
            variant="vermilion"
            disabled={deleteCodeInput.trim().toUpperCase() !== deleting?.code}
            loading={deleteMutation.isPending}
            loadingLabel="Tearing down…"
            onClick={() => void handleConfirmDelete()}
            className="w-full"
          >
            Confirm tear down
          </Button>
        </div>
      </Dialog>
    </section>
  );
}
