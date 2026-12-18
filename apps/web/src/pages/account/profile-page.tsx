import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { KeyRound, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { useGetCustomerProfileQuery, useUpdateCustomerMobileMutation, useUpdateCustomerProfileMutation } from '@/features/account/account.api';
import { apiErrorMessage } from '@/lib/api-error-message';
import { AccountPanel, AccountSkeleton, AccountState } from '@/components/account/account-ui';
import { Button } from '@/components/ui/storefront';

const validPhone = (value: string) => /^\+?[1-9]\d{7,14}$/.test(value.replace(/[\s()-]/g, ''));

export function ProfilePage() {
  const { data, isLoading, isError, refetch } = useGetCustomerProfileQuery();
  const [updateName, nameState] = useUpdateCustomerProfileMutation();
  const [updateMobile, mobileState] = useUpdateCustomerMobileMutation();
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [editing, setEditing] = useState(false);
  const profile = data?.data.profile;
  useEffect(() => { if (profile) { setName(profile.name); setPhone(profile.phone || ''); } }, [profile?.name, profile?.phone]);
  if (isLoading) return <AccountSkeleton/>;
  if (isError || !profile) return <AccountState error title="Profile unavailable" message="We couldn’t load your profile details." retry={refetch}/>;
  const save = async (event: FormEvent) => {
    event.preventDefault(); const normalizedPhone = phone.replace(/[\s()-]/g, '');
    if (name.trim().length < 2 || name.trim().length > 120) { toast.error('Name must be between 2 and 120 characters.'); return; }
    if (!validPhone(normalizedPhone)) { toast.error('Enter a valid mobile number in international format, such as +919876543210.'); return; }
    try {
      if (name.trim() !== profile.name) await updateName({ name: name.trim() }).unwrap();
      if (normalizedPhone !== profile.phone) await updateMobile({ phone: normalizedPhone }).unwrap();
      setEditing(false); toast.success('Profile changes saved.');
    } catch (cause) { toast.error(apiErrorMessage(cause, 'Could not save your profile.')); }
  };
  const cancel = () => { setName(profile.name); setPhone(profile.phone || ''); setEditing(false); };
  return <AccountPanel title="Profile information" eyebrow="Your details"><div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-secondary/70 p-4"><div className="flex items-center gap-4"><span className="grid h-12 w-12 place-items-center rounded-full bg-background text-primary"><UserRound/></span><div><p className="font-semibold">{profile.name}</p><p className="text-sm text-muted-foreground">{profile.email}</p></div></div>{!editing && <Button type="button" onClick={() => setEditing(true)} className="min-h-10 px-4 text-xs">Edit profile</Button>}</div>
    <form onSubmit={save} className="mt-6"><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Name<input required minLength={2} maxLength={120} readOnly={!editing} value={name} onChange={(event) => setName(event.target.value)} className={`mt-2 min-h-12 w-full rounded-xl border px-4  ${editing ? 'bg-background' : 'bg-muted/50 text-muted-foreground'}`}/></label><label className="text-sm font-medium">Email address<input readOnly value={profile.email} className="mt-2 min-h-12 w-full rounded-xl border bg-muted/50 px-4 text-muted-foreground"/><span className="mt-1 block text-xs font-normal text-muted-foreground">Email changes are not supported.</span></label><label className="text-sm font-medium sm:col-span-2">Mobile number<input required type="tel" autoComplete="tel" maxLength={20} readOnly={!editing} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91 98765 43210" className={`mt-2 min-h-12 w-full rounded-xl border px-4  ${editing ? 'bg-background' : 'bg-muted/50 text-muted-foreground'}`}/><span className="mt-1 block text-xs font-normal text-muted-foreground">Use international format, for example +919876543210.</span></label></div>{editing && <div className="mt-5 flex flex-wrap gap-3"><Button disabled={nameState.isLoading || mobileState.isLoading}>{nameState.isLoading || mobileState.isLoading ? 'Saving…' : 'Save profile changes'}</Button><button type="button" onClick={cancel} className="min-h-11 rounded-full border px-5 text-sm font-semibold">Cancel</button></div>}</form>
    <div className="mt-7 border-t pt-5"><h2 className="font-semibold">Password & security</h2><p className="mt-1 text-sm text-muted-foreground">Reset your password using an email verification code.</p><Link to="/forgot-password" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold"><KeyRound size={16}/> Change password</Link></div></AccountPanel>;
}
