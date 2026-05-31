import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Shadcn UI Components
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui/card";

// Icons
import { ShieldAlert, Lock, Mail, Loader2, Bike } from "lucide-react";

export default function Login() {
  const navigate = useNavigate();
  const { signIn, session, loading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Security Interceptor: If a valid admin session is already live, bypass this page
  useEffect(() => {
    if (!loading && session) {
      navigate("/admin", { replace: true });
    }
  }, [session, loading, navigate]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;

    setAuthLoading(true);
    setErrorMsg("");

    try {
      await signIn(email.trim(), password);
      // Success triggers AuthContext listener, forwarding the route via our useEffect hook
    } catch (err) {
      console.error("Authentication gate rejection:", err.message);
      setErrorMsg("Access Denied! Invalid admin cryptographic credentials.");
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4">
      <Card className="w-full max-w-md border-slate-200 shadow-xl">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto bg-slate-900 text-white p-3 rounded-full w-fit mb-1 shadow-sm">
            <Bike className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl font-black tracking-tight text-slate-900">
            Admin Fleet Terminal
          </CardTitle>
          <CardDescription>
            Authenticate your credentials to access active routing streams and
            shift toggles.
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleLoginSubmit}>
          <CardContent className="space-y-4">
            {/* Error Notification Alert */}
            {errorMsg && (
              <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 font-medium rounded-lg flex items-center gap-2 animate-shake">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Email Field Group */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <Input
                  required
                  type="email"
                  placeholder="admin..bebawebapp.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10 h-11 border-slate-300"
                  disabled={authLoading}
                />
              </div>
            </div>

            {/* Password Field Group */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Password Signature
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <Input
                  required
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 h-11 border-slate-300"
                  disabled={authLoading}
                />
              </div>
            </div>
          </CardContent>

          <CardFooter className="bg-slate-50/50 border-t pt-4 mt-4">
            <Button
              type="submit"
              disabled={authLoading}
              className="w-full h-11 text-sm font-bold shadow-sm transition-all"
            >
              {authLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Authorizing Token
                  Locks...
                </span>
              ) : (
                "Unlock Admin Dashboard"
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
