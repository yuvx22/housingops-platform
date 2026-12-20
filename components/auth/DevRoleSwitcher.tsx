import { loginAsDevUser } from "@/lib/auth/actions";

type DevUser = {
  id: string;
  name: string;
  email: string;
  roleLabel: string;
};

export default function DevRoleSwitcher({ users }: { users: DevUser[] }) {
  return (
    <div className="space-y-2">
      {users.map((user) => (
        <form key={user.id} action={loginAsDevUser.bind(null, user.id)}>
          <button
            type="submit"
            className="flex w-full items-center justify-between rounded-lg border border-slate-700 px-3 py-2 text-left text-sm text-slate-300 transition-colors duration-150 hover:border-cyan-500/40 hover:bg-slate-800"
          >
            <span>
              <span className="font-medium text-slate-100">{user.roleLabel}</span>
              <span className="ml-2 text-slate-500">{user.email}</span>
            </span>
            <span className="text-xs font-medium uppercase tracking-wide text-cyan-400">
              Sign in
            </span>
          </button>
        </form>
      ))}
    </div>
  );
}
