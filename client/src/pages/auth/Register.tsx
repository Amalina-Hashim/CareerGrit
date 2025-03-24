import AuthForm from "@/components/auth/AuthForm";

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F4F4] py-12 px-4 sm:px-6 lg:px-8">
      <AuthForm initialFormType="register" />
    </div>
  );
}
