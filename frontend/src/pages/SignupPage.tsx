import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Mail,
  Phone,
  Trash2,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { z } from "zod";
import { ApiError } from "@/api/client";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";

const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters")
    .max(150, "Organization name cannot exceed 150 characters"),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s\-()]{6,25}$/, "Enter a valid phone number")
    .refine((val) => {
      const digits = val.replace(/\D/g, "");
      return digits.length >= 7 && digits.length <= 15;
    }, "Phone number must contain 7 to 15 digits"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password cannot exceed 128 characters")
    .refine((val) => val.trim().length > 0, "Password cannot be only spaces"),
  description: z.string().trim().max(1000, "Description is too long").optional(),
});

type SignupFormValues = z.infer<typeof signupSchema>;

export function SignupPage() {
  const { organization, signup } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
  });

  const descriptionLength = watch("description")?.length ?? 0;

  if (organization) {
    return <Navigate to="/dashboard" replace />;
  }

  function clearLogo() {
    setLogoError(null);
    setLogoFile(null);
    setLogoPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      clearLogo();
      return;
    }

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setLogoError("Logo must be a PNG, JPEG, or WebP image.");
      e.target.value = "";
      setLogoFile(null);
      setLogoPreview(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLogoError("Logo image cannot exceed 5 MB.");
      e.target.value = "";
      setLogoFile(null);
      setLogoPreview(null);
      return;
    }

    setLogoError(null);
    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = () => setLogoPreview(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(file);
  }

  async function onSubmit(values: SignupFormValues) {
    setServerError(null);
    const formData = new FormData();
    formData.append("name", values.name);
    formData.append("email", values.email);
    formData.append("phone", values.phone);
    formData.append("password", values.password);
    if (values.description) {
      formData.append("description", values.description);
    }
    if (logoFile) {
      formData.append("logo", logoFile);
    }

    try {
      await signup(formData);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : "Unable to register organization.");
    }
  }

  return (
    <AuthLayout
      badge="Free Organizer Account"
      headline="Launch branded event pages in minutes."
      subheadline="Create your organization workspace to publish unlimited free events, collect custom registrations, and issue QR passes."
      maxWidthClass="max-w-xl"
    >
      <Card className="rounded-2xl border-slate-200/90 bg-white shadow-xl shadow-slate-200/60">
        <CardHeader className="space-y-2 pb-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Building2 className="h-5 w-5" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight text-slate-900">
            Register Your Organization
          </CardTitle>
          <CardDescription className="text-sm text-slate-600">
            Set up your organizer profile to create events and manage attendees.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <AlertBanner
              variant="error"
              message={serverError}
              onDismiss={() => setServerError(null)}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="name" className="text-slate-700">
                  Organization Name *
                </Label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="name"
                    maxLength={150}
                    placeholder="TechClub University"
                    className="h-10 pl-9"
                    aria-invalid={Boolean(errors.name)}
                    {...register("name")}
                  />
                </div>
                {errors.name && (
                  <p className="text-xs font-medium text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-slate-700">
                  Official Email *
                </Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="email"
                    type="email"
                    maxLength={255}
                    placeholder="team@techclub.org"
                    autoComplete="email"
                    className="h-10 pl-9"
                    aria-invalid={Boolean(errors.email)}
                    {...register("email")}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs font-medium text-destructive">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone" className="text-slate-700">
                  Phone Number *
                </Label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="phone"
                    maxLength={26}
                    placeholder="+91 98765 43210"
                    autoComplete="tel"
                    className="h-10 pl-9"
                    aria-invalid={Boolean(errors.phone)}
                    {...register("phone")}
                  />
                </div>
                {errors.phone && (
                  <p className="text-xs font-medium text-destructive">{errors.phone.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-slate-700">
                Password *
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  maxLength={128}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  className="h-10 pr-10"
                  aria-invalid={Boolean(errors.password)}
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:text-slate-700"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs font-medium text-destructive">{errors.password.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="logo" className="text-slate-700">
                Organization Logo (optional)
              </Label>
              <div className="flex flex-wrap items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                {logoPreview ? (
                  <img
                    src={logoPreview}
                    alt="Logo preview"
                    className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-white object-cover shadow-xs"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-slate-400">
                    <ImagePlus className="h-5 w-5" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <p className="truncate text-xs font-medium text-slate-700">
                    {logoFile ? logoFile.name : "Upload a square brand mark or club emblem"}
                  </p>
                  <p className="text-[11px] text-slate-500">PNG, JPEG, or WebP · up to 5 MB</p>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    id="logo"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    aria-invalid={Boolean(logoError)}
                    onChange={handleLogoChange}
                    className="sr-only"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {logoFile ? "Replace" : "Choose Image"}
                  </Button>
                  {logoFile && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={clearLogo}
                      className="text-slate-500 hover:text-destructive"
                      aria-label="Remove logo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
              {logoError && <p className="text-xs font-medium text-destructive">{logoError}</p>}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="description" className="text-slate-700">
                  Organization Description (optional)
                </Label>
                <span className="text-[11px] text-slate-400">{descriptionLength}/1000</span>
              </div>
              <Textarea
                id="description"
                rows={3}
                maxLength={1000}
                placeholder="Tell attendees what your organization hosts..."
                aria-invalid={Boolean(errors.description)}
                {...register("description")}
              />
              {errors.description && (
                <p className="text-xs font-medium text-destructive">{errors.description.message}</p>
              )}
            </div>

            <Button type="submit" className="h-10 w-full gap-2 font-semibold" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating organization...
                </>
              ) : (
                <>
                  Create Organization Account
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
            Already registered?{" "}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Sign in
            </Link>
          </div>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
