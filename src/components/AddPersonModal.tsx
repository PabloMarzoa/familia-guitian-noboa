import { useEffect, useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import type { FamilyTreeData, Gender, LinkStatus, Person } from '../types/family';
import { createPerson } from '../api/client';
import { getFullName } from '../utils/treeLayout';

export type RelativeLinkRole = 'father' | 'mother' | 'child' | 'sibling' | 'spouse' | '';

interface AddPersonModalProps {
  tree: FamilyTreeData;
  defaultLinkPersonId?: string | null;
  defaultLinkRole?: RelativeLinkRole;
  onClose: () => void;
  onCreated: (person: Person, tree: FamilyTreeData) => void;
}

export function AddPersonModal({
  tree,
  defaultLinkPersonId = null,
  defaultLinkRole = '',
  onClose,
  onCreated,
}: AddPersonModalProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState<Gender>(
    defaultLinkRole === 'mother' ? 'female' : defaultLinkRole === 'father' ? 'male' : 'male'
  );
  const [status, setStatus] = useState<LinkStatus>('confirmed');
  const [birthDate, setBirthDate] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [deathDate, setDeathDate] = useState('');
  const [linkToPersonId, setLinkToPersonId] = useState(defaultLinkPersonId || '');
  const [linkRole, setLinkRole] = useState<RelativeLinkRole>(
    defaultLinkRole || (defaultLinkPersonId ? 'father' : '')
  );
  const [otherParentId, setOtherParentId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const peopleList = Object.values(tree.people).sort((a, b) =>
    getFullName(a).localeCompare(getFullName(b))
  );

  const linkedTarget = linkToPersonId ? tree.people[linkToPersonId] : undefined;

  // Auto-select the target person's spouse as the other parent when adding a child
  useEffect(() => {
    if (linkRole === 'child' && linkedTarget) {
      const defaultSpouse = linkedTarget.spouseIds.find((sid) => Boolean(tree.people[sid])) || '';
      setOtherParentId(defaultSpouse);
    } else {
      setOtherParentId('');
    }
  }, [linkRole, linkToPersonId, linkedTarget, tree.people]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() && !lastName.trim()) {
      setError('Introduce al menos un nombre o apellido.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await createPerson({
        firstName,
        lastName,
        gender,
        status,
        birthDate,
        birthPlace,
        deathDate,
        linkToPersonId: linkToPersonId || undefined,
        linkRole: linkToPersonId && linkRole ? linkRole : undefined,
        otherParentId: linkRole === 'child' && otherParentId ? otherParentId : undefined,
      });
      onCreated(result.person, result.tree);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear la persona.');
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] shadow-2xl overflow-hidden heritage-panel"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[var(--text-accent)]" />
            <h2 className="font-heritage text-xl text-[var(--text-primary)]">
              Añadir persona al árbol
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar diálogo"
            className="h-9 w-9 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 max-h-[82dvh] overflow-y-auto drawer-scroll">
          {error && (
            <div className="rounded-lg bg-[#361e1e] border border-[#8c4343] px-3 py-2 text-sm text-[#f0b4b4]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-sm font-medium text-[var(--text-muted)] mb-1.5">
                Nombre *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Ej. Manuel"
                className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3 py-2 text-[15px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-accent)]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-muted)] mb-1.5">
                Apellidos
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Ej. Guitián de Noboa"
                className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3 py-2 text-[15px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-accent)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-sm font-medium text-[var(--text-muted)] mb-1.5">
                Género
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3 py-2 text-[15px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-accent)]"
              >
                <option value="male">Masculino</option>
                <option value="female">Femenino</option>
                <option value="other">Otro / Sin definir</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-muted)] mb-1.5">
                Estado
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as LinkStatus)}
                className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3 py-2 text-[15px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-accent)]"
              >
                <option value="confirmed">Confirmado</option>
                <option value="proposed">Propuesta</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-sm font-medium text-[var(--text-muted)] mb-1.5">
                Nacimiento
              </label>
              <input
                type="text"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                placeholder="Ej. 1985-04-12 o 1985"
                className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3 py-2 text-[15px] text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-muted)] mb-1.5">
                Fallecimiento
              </label>
              <input
                type="text"
                value={deathDate}
                onChange={(e) => setDeathDate(e.target.value)}
                placeholder="Vacío si vive"
                className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3 py-2 text-[15px] text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-muted)] mb-1.5">
              Lugar de nacimiento
            </label>
            <input
              type="text"
              value={birthPlace}
              onChange={(e) => setBirthPlace(e.target.value)}
              placeholder="Ej. Lugo, Galicia"
              className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3 py-2 text-[15px] text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
            />
          </div>

          {/* Relationship linking */}
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-sm font-medium text-[var(--text-muted)] mb-1.5">
                  Vínculo con
                </label>
                <select
                  value={linkToPersonId}
                  onChange={(e) => setLinkToPersonId(e.target.value)}
                  className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-2.5 py-2 text-[15px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-accent)]"
                >
                  <option value="">— Sin vincular —</option>
                  {peopleList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {getFullName(p)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-muted)] mb-1.5">
                  Es su...
                </label>
                <select
                  value={linkRole}
                  disabled={!linkToPersonId}
                  onChange={(e) => setLinkRole(e.target.value as RelativeLinkRole)}
                  className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-2.5 py-2 text-[15px] text-[var(--text-primary)] disabled:opacity-40 focus:outline-none focus:border-[var(--text-accent)]"
                >
                  <option value="father">Padre</option>
                  <option value="mother">Madre</option>
                  <option value="child">Hijo / Hija</option>
                  <option value="sibling">Hermano / Hermana</option>
                  <option value="spouse">Pareja / Cónyuge</option>
                </select>
              </div>
            </div>

            {/* Co-parent selector when adding a child */}
            {linkToPersonId && linkRole === 'child' && (
              <div>
                <label className="block text-sm font-medium text-[var(--text-muted)] mb-1.5">
                  Otro progenitor (
                  {linkedTarget?.gender === 'female' ? 'padre' : 'madre / otro progenitor'})
                </label>
                <select
                  value={otherParentId}
                  onChange={(e) => setOtherParentId(e.target.value)}
                  className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-2.5 py-2 text-[15px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-accent)]"
                >
                  <option value="">— Sin definir —</option>
                  {peopleList
                    .filter((p) => p.id !== linkToPersonId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {getFullName(p)}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {linkToPersonId && linkRole === 'sibling' && linkedTarget && (
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Compartirá automáticamente los progenitores de{' '}
                <strong className="text-[var(--text-primary)]">{getFullName(linkedTarget)}</strong> y
                se ordenará por fecha de nacimiento (mayores a la izquierda, menores a la derecha).
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-60 text-[var(--btn-primary-text)] font-semibold px-5 py-2.5 text-sm"
            >
              {submitting ? 'Guardando...' : 'Crear y guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
