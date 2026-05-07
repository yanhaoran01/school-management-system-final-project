import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Building2, KeyRound, LogIn, Mail, RefreshCw, ShieldCheck, UserRoundCog } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { COPYRIGHT_NOTICE } from "@/lib/copyright";
import { canAccessPath, getHomePathForUser } from "@/lib/auth/access-control";
import { getLoginChallenge, type LoginChallenge } from "@/lib/api/auth";

const PRESET_ACCOUNTS = [
  { id: "admin", label: "程景明", email: "admin@school.edu", password: "Admin@123456", role: "超级管理员", home: "全校后台" },
  { id: "academic", label: "林知夏", email: "academic@school.edu", password: "Admin@123456", role: "教务管理员", home: "教务后台" },
  { id: "college", label: "程思源", email: "college@school.edu", password: "Admin@123456", role: "院系管理员", home: "院系后台" },
  { id: "teacher", label: "陆承泽", email: "teacher@school.edu", password: "Admin@123456", role: "任课教师", home: "成绩录入" },
  { id: "counselor", label: "叶思涵", email: "counselor@school.edu", password: "Admin@123456", role: "辅导员", home: "学生管理" },
  { id: "student-normal", label: "林昱辰", email: "20230001@school.edu", password: "Admin@123456", role: "学生", home: "学生端" },
  { id: "student-change", label: "周砚宁", email: "20230004@school.edu", password: "Admin@123456", role: "学生", home: "学生端" },
  { id: "student-attendance", label: "程舒然", email: "20230006@school.edu", password: "Admin@123456", role: "学生", home: "学生端" },
  { id: "student-fee", label: "何嘉砚", email: "20230009@school.edu", password: "Admin@123456", role: "学生", home: "学生端" },
  { id: "parent-fee", label: "何远航", email: "parent.20230009@school.edu", password: "Admin@123456", role: "家长", home: "家长端" },
  { id: "parent-attendance", label: "程晓岚", email: "parent.20230006@school.edu", password: "Admin@123456", role: "家长", home: "家长端" }
];

export function LoginPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedAccountId, setSelectedAccountId] = useState(PRESET_ACCOUNTS[0].id);
  const [email, setEmail] = useState(PRESET_ACCOUNTS[0].email);
  const [password, setPassword] = useState(PRESET_ACCOUNTS[0].password);
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const selectedAccount = PRESET_ACCOUNTS.find((account) => account.id === selectedAccountId);
  const challengeExpiresIn = challenge
    ? Math.max(0, Math.ceil((new Date(challenge.expiresAt).getTime() - nowMs) / 1000))
    : 0;
  const challengeExpired = !!challenge && challengeExpiresIn <= 0;

  const from = useMemo(() => {
    const state = location.state as { from?: string } | null;
    return state?.from && state.from !== "/login" ? state.from : null;
  }, [location.state]);

  const refreshChallenge = useCallback(async () => {
    setChallengeLoading(true);
    try {
      const next = await getLoginChallenge();
      setChallenge(next);
      setCaptchaAnswer("");
      setNowMs(Date.now());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "验证码加载失败");
    } finally {
      setChallengeLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshChallenge();
  }, [refreshChallenge]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const applyPreset = (accountId: string) => {
    const account = PRESET_ACCOUNTS.find((item) => item.id === accountId);
    if (!account) return;
    setSelectedAccountId(account.id);
    setEmail(account.email);
    setPassword(account.password);
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email || !password) {
      toast.error("请输入邮箱和密码");
      return;
    }
    if (challengeExpired) {
      toast.error("验证码已过期，请刷新");
      return;
    }
    if (!challenge || !captchaAnswer.trim()) {
      toast.error("请先完成计算验证码");
      return;
    }
    setSubmitting(true);
    try {
      const user = await auth.signIn(email, password, {
        challengeId: challenge.challengeId,
        captchaAnswer
      });
      toast.success("登录成功");
      const target = from && canAccessPath(user, from) ? from : getHomePathForUser(user);
      navigate(target, { replace: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : "登录失败";
      toast.error(message);
      void refreshChallenge();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#F6F2EA] text-[#111111]">
      <img
        className="login-background-video absolute inset-0 h-full w-full object-cover opacity-95 saturate-[1.08]"
        src="/media/login-background-poster.png"
        alt=""
        aria-hidden="true"
      />
      <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.92)_0%,rgba(255,255,255,0.62)_47%,rgba(245,248,247,0.88)_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.18),rgba(255,255,255,0.72))]" />
      <div className="absolute inset-x-0 bottom-0 h-28 bg-[linear-gradient(180deg,transparent,rgba(246,242,234,0.82))]" />

      <header className="pointer-events-none absolute left-5 top-5 z-10 hidden items-center gap-3 rounded-[8px] border border-white/70 bg-white/50 px-4 py-2 text-[13px] font-semibold text-[#111111] shadow-[0_18px_60px_-42px_rgba(17,17,17,0.72)] backdrop-blur-xl sm:flex">
        <Building2 className="h-4 w-4 text-[#FF4B51]" />
        <span>四川外国语大学</span>
        <span className="h-3 w-px bg-[#111111]/16" />
        <span className="text-[#4F5752]">高校学生综合管理系统</span>
      </header>

      <main className="relative z-10 grid min-h-screen items-center gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_430px] lg:px-20">
        <section className="hidden max-w-[720px] pt-10 lg:block">
          <div className="mb-5 inline-flex items-center gap-2 rounded-[8px] border border-white/70 bg-white/46 px-3 py-2 text-[12px] font-bold text-[#D71920] shadow-[0_18px_54px_-42px_rgba(17,17,17,0.65)] backdrop-blur-xl">
            <ShieldCheck className="h-4 w-4" />
            统一身份认证
          </div>
          <h1 className="max-w-[620px] text-[54px] font-black leading-[1.05] tracking-normal text-[#111111]">
            四川外国语大学
            <span className="block text-[#315F55]">学生综合管理系统</span>
          </h1>
          <p className="mt-5 max-w-[520px] text-[15px] font-medium leading-7 text-[#4F5752]">
            以真实账号进入教务、院系、教师、学生与家长工作台。
          </p>
        </section>

        <section className="max-h-[calc(100svh-56px)] w-full max-w-[430px] overflow-y-auto rounded-[8px] border border-white/70 bg-white/[0.58] p-5 text-[#111111] shadow-[0_28px_90px_-52px_rgba(17,17,17,0.78)] backdrop-blur-2xl sm:p-6 lg:justify-self-end">
          <div className="mb-5">
            <div className="text-[11px] font-bold tracking-[0.08em] text-[#D71920]">统一身份登录</div>
            <h1 className="mt-2 text-[28px] font-black leading-tight tracking-normal text-[#111111]">登录系统</h1>
            <p className="mt-2 text-[13px] leading-5 text-[#5F6862]">请输入账号密码，并完成计算验证码。</p>
          </div>

          <form className="grid gap-4" onSubmit={onSubmit}>
            <label className="grid gap-2 text-[12px] font-bold text-[#4F5752]">
              邮箱
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A837E]" />
                <Input
                  value={email}
                  onChange={(event) => {
                    setSelectedAccountId("custom");
                    setEmail(event.target.value);
                  }}
                  className="h-11 border-white/80 bg-white/74 pl-9 text-[#111111] shadow-[inset_0_1px_0_rgba(255,255,255,0.74)] placeholder:text-[#7A837E] focus:border-[#D71920]/40 focus:ring-[#D71920]/14"
                  type="email"
                  autoComplete="username"
                />
              </div>
            </label>

            <label className="grid gap-2 text-[12px] font-bold text-[#4F5752]">
              密码
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A837E]" />
                <Input
                  value={password}
                  onChange={(event) => {
                    setSelectedAccountId("custom");
                    setPassword(event.target.value);
                  }}
                  className="h-11 border-white/80 bg-white/74 pl-9 text-[#111111] shadow-[inset_0_1px_0_rgba(255,255,255,0.74)] placeholder:text-[#7A837E] focus:border-[#D71920]/40 focus:ring-[#D71920]/14"
                  type="password"
                  autoComplete="current-password"
                />
              </div>
            </label>

            <section className="rounded-[8px] border border-white/76 bg-white/48 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.72)]">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[12px] font-bold text-[#111111]">
                  <ShieldCheck className="h-4 w-4 text-[#D71920]" />
                  计算验证
                </div>
                <div className="flex items-center gap-2">
                  <span className={`font-mono-num text-[11px] font-bold ${challengeExpired ? "text-[#D71920]" : "text-[#5F6862]"}`}>
                    {challenge ? `${challengeExpiresIn}s` : "--"}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 border border-white/80 bg-white/60 text-[#111111] hover:bg-white/86"
                    onClick={() => void refreshChallenge()}
                    disabled={challengeLoading}
                    aria-label="刷新验证码"
                  >
                    <RefreshCw className={`h-4 w-4 ${challengeLoading ? "animate-spin" : ""}`} />
                  </Button>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-[148px_minmax(0,1fr)]">
                <div className="flex h-11 items-center justify-center overflow-hidden rounded-[6px] border border-white/80 bg-white/82">
                  {challengeLoading || !challenge || challengeExpired ? (
                    <span className="text-[12px] font-semibold text-[#7A837E]">
                      {challengeLoading ? "加载中" : challengeExpired ? "已过期" : "待刷新"}
                    </span>
                  ) : (
                    <img src={challenge.captchaImage} alt="计算验证码" className="h-10 w-[150px] max-w-none" />
                  )}
                </div>
                <Input
                  value={captchaAnswer}
                  onChange={(event) => setCaptchaAnswer(event.target.value)}
                  inputMode="numeric"
                  placeholder="输入计算结果"
                  autoComplete="off"
                  disabled={challengeExpired}
                  className="h-11 border-white/80 bg-white/82 text-[#111111] placeholder:text-[#7A837E] focus:border-[#D71920]/40 focus:ring-[#D71920]/14"
                />
              </div>
            </section>

            <Button type="submit" size="lg" className="h-11 bg-[#111111] text-white shadow-[0_18px_42px_-28px_rgba(17,17,17,0.92)] hover:bg-[#2A2A26]" disabled={submitting || challengeLoading || challengeExpired}>
              <LogIn className="h-4 w-4" />
              {submitting ? "登录中..." : "登录"}
            </Button>
          </form>

          <details className="mt-4 rounded-[8px] border border-white/76 bg-white/42 px-3 py-2 text-[12px] text-[#5F6862] shadow-[inset_0_1px_0_rgba(255,255,255,0.68)]">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold text-[#111111] marker:hidden">
              <span className="inline-flex items-center gap-2">
                <UserRoundCog className="h-4 w-4 text-[#D71920]" />
                  使用预设账号
              </span>
              <span className="text-[#6A736E]">{selectedAccount?.label ?? "手动输入"}</span>
            </summary>
            <div className="mt-3 grid max-h-[300px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {PRESET_ACCOUNTS.map((account) => (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => applyPreset(account.id)}
                  className={`relative rounded-[6px] border py-2 pl-3 pr-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.72)] transition hover:border-[#D71920]/24 hover:bg-white/82 ${
                    selectedAccountId === account.id
                      ? "border-[#D71920]/34 bg-[#FFF7EA] text-[#111111] shadow-[0_14px_34px_-28px_rgba(17,17,17,0.72),inset_0_1px_0_rgba(255,255,255,0.86)]"
                      : "border-white/76 bg-white/50 text-[#26312C]"
                  }`}
                >
                  {selectedAccountId === account.id ? <span className="absolute bottom-2 left-0 top-2 w-0.5 rounded-r-full bg-[#D71920]" /> : null}
                  <span className="block text-[12px] font-black text-[#111111]">{account.label}</span>
                  <span className="mt-0.5 block truncate text-[11px] font-semibold text-[#3F4843]">{account.email}</span>
                  <span className="mt-1 block text-[11px] font-medium leading-4 text-[#5F6862]">{account.role} / {account.home}</span>
                </button>
              ))}
            </div>
                <p className="mt-2 text-[11px] leading-5 text-[#6A736E]">预设账号默认密码为 Admin@123456，选择后会自动填充。</p>
          </details>
        </section>
      </main>

      <p className="pointer-events-none absolute bottom-4 left-0 right-0 z-10 text-center text-[11px] font-semibold text-[#5F6862]/80">{COPYRIGHT_NOTICE}</p>
    </div>
  );
}
