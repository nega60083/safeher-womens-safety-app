import React, { useState } from 'react';
import {
  UserPlus,
  Trash2,
  Send,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import { GuardianContact } from '../types/safety';

interface GuardianCircleScreenProps {
  guardians: GuardianContact[];
  onAddGuardian: (contact: Omit<GuardianContact, 'id' | 'alertStatus' | 'ackStatus' | 'lastUpdated'>) => void;
  onRemoveGuardian: (id: string) => void;
  onToggleTier: (id: string) => void;
  onSendSimulatedPing: (id: string) => void;
  onSimulateAck: (id: string) => void;
}

export const GuardianCircleScreen: React.FC<GuardianCircleScreenProps> = ({
  guardians,
  onAddGuardian,
  onRemoveGuardian,
  onToggleTier,
  onSendSimulatedPing,
  onSimulateAck,
}) => {
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('Friend');
  const [phone, setPhone] = useState('');
  const [tier, setTier] = useState<'Primary' | 'Secondary'>('Primary');
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    if (!cleanName || !cleanPhone) {
      setFormError('Please enter both a contact name and phone number.');
      return;
    }
    setFormError(null);
    onAddGuardian({
      name: cleanName,
      relationship: relationship.trim() || 'Trusted Contact',
      phone: cleanPhone,
      tier,
      isDemo: true,
    });
    setName('');
    setPhone('');
  };

  const getStatusDisplay = (contact: GuardianContact) => {
    switch (contact.ackStatus) {
      case 'acknowledged':
        return {
          label: 'Acknowledged (Simulated)',
          color: 'text-emerald-300',
          Icon: CheckCircle2,
        };
      case 'alert_sent':
        return {
          label: 'Alert Sent — Awaiting Ack (Simulated)',
          color: 'text-amber-300',
          Icon: Clock,
        };
      case 'escalated':
        return {
          label: 'Escalation Triggered (Simulated)',
          color: 'text-rose-300',
          Icon: AlertTriangle,
        };
      default:
        return {
          label: 'Standby · Ready',
          color: 'text-purple-200',
          Icon: ShieldCheck,
        };
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-purple-300">
          Guardian Circle · Stored Locally
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
          Trusted Contacts & Alert Status
        </h1>
        <p className="text-sm text-slate-300 mt-1">
          Add or manage people who receive simulated SOS and missed check-in alerts. Changes save automatically to local browser storage.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Add Guardian Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-3xl bg-[#10142A] border border-purple-500/20 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-base font-display font-semibold text-white">
            <UserPlus className="w-5 h-5 text-pink-400" />
            <span>Add Trusted Guardian</span>
          </div>

          {formError && (
            <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/30 rounded-xl px-3 py-2">
              {formError}
            </p>
          )}

          <div className="space-y-1.5">
            <label htmlFor="guardian-name" className="block text-xs font-medium text-purple-200">
              Full Name
            </label>
            <input
              id="guardian-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Rhea Menon"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#080B1A] border border-purple-500/25 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-pink-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="guardian-rel" className="block text-xs font-medium text-purple-200">
                Relationship
              </label>
              <input
                id="guardian-rel"
                type="text"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                placeholder="Sister, Friend..."
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#080B1A] border border-purple-500/25 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-pink-400"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="guardian-tier" className="block text-xs font-medium text-purple-200">
                Alert Tier
              </label>
              <select
                id="guardian-tier"
                value={tier}
                onChange={(e) => setTier(e.target.value as 'Primary' | 'Secondary')}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080B1A] border border-purple-500/25 text-white text-sm focus:outline-none focus:border-pink-400"
              >
                <option value="Primary">Primary (Immediate)</option>
                <option value="Secondary">Secondary (Escalation)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="guardian-phone" className="block text-xs font-medium text-purple-200">
              Phone Number (Demo)
            </label>
            <input
              id="guardian-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXX XXXXX"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#080B1A] border border-purple-500/25 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-pink-400"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] py-2.5 px-5 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-semibold text-sm transition-all cursor-pointer"
          >
            Add to Guardian Circle
          </button>
        </form>

        {/* Right: Contacts List & Simulated Ack Status */}
        <div className="lg:col-span-7 space-y-3">
          {guardians.length === 0 ? (
            <div className="rounded-3xl bg-[#10142A] border border-purple-500/20 p-8 text-center space-y-2">
              <p className="text-base font-semibold text-white">No guardians added yet</p>
              <p className="text-sm text-slate-400">
                Add at least one trusted contact on the left to test simulated SOS alerts and check-in escalations.
              </p>
            </div>
          ) : (
            guardians.map((contact) => {
              const status = getStatusDisplay(contact);
              const StatusIcon = status.Icon;

              return (
                <div
                  key={contact.id}
                  className="rounded-2xl bg-[#10142A] border border-purple-500/20 p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-purple-300">
                        <button
                          type="button"
                          onClick={() => onToggleTier(contact.id)}
                          className="hover:text-pink-300 underline underline-offset-2"
                          title="Click to switch Primary / Secondary tier"
                        >
                          {contact.tier} Tier
                        </button>
                        <span aria-hidden="true">·</span>
                        <span>{contact.relationship}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-slate-400">{contact.lastUpdated}</span>
                      </div>
                      <h2 className="font-display text-lg font-semibold text-white mt-0.5 truncate">
                        {contact.name}
                      </h2>
                      <p className="font-mono-tabular text-xs text-slate-400">{contact.phone}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveGuardian(contact.id)}
                      aria-label={`Remove ${contact.name}`}
                      className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Alert & Acknowledgement Status Row */}
                  <div className="pt-3 border-t border-purple-500/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className={`flex items-center gap-1.5 text-xs font-semibold ${status.color}`}>
                        <StatusIcon className="w-4 h-4 shrink-0" />
                        <span>{status.label}</span>
                      </div>
                      <p className="text-xs text-slate-400">{contact.alertStatus}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSendSimulatedPing(contact.id)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-purple-600/25 hover:bg-purple-600/35 border border-purple-400/35 text-xs font-medium text-purple-100 flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Sim. Ping</span>
                      </button>

                      {contact.ackStatus !== 'acknowledged' && (
                        <button
                          type="button"
                          onClick={() => onSimulateAck(contact.id)}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-medium text-emerald-200 flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Sim. Ack</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
