import { useState } from "react";
import { useLogin, useRegister } from "@/lib/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { loginSchema, registerSchema } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { useLocation } from "wouter";
import { Checkbox } from "@/components/ui/checkbox";

type AuthFormType = "login" | "register";

interface AuthFormProps {
  initialFormType?: AuthFormType;
}

export default function AuthForm({ initialFormType = "login" }: AuthFormProps) {
  const [formType, setFormType] = useState<AuthFormType>(initialFormType);
  const [, setLocation] = useLocation();
  
  const login = useLogin();
  const register = useRegister();

  const loginForm = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    }
  });

  const registerForm = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
      firstName: "",
      lastName: "",
      role: "user" as const
    }
  });

  const handleLoginSubmit = loginForm.handleSubmit(async (data) => {
    try {
      await login.mutateAsync(data);
      setLocation("/");
    } catch (error) {
      console.error("Login error:", error);
      // Error is already handled by the mutation
    }
  });

  const handleRegisterSubmit = registerForm.handleSubmit(async (data) => {
    try {
      await register.mutateAsync(data);
      setLocation("/");
    } catch (error) {
      console.error("Registration error:", error);
      // Error is already handled by the mutation
    }
  });

  return (
    <div className="max-w-md w-full space-y-8">
      <div>
        <div className="flex justify-center">
          <div className="h-12 w-12 bg-[#4A90E2] rounded-md flex items-center justify-center text-white font-bold">
            CG
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-[#4A4A4A]">
          Career Grit 2.0
        </h2>
        <p className="mt-2 text-center text-sm text-gray-600">
          Your path to career success starts here
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex border-b border-gray-200 mb-6">
            <button 
              className={`py-2 px-4 font-medium ${
                formType === "login" 
                  ? "text-[#4A90E2] border-b-2 border-[#4A90E2]" 
                  : "text-gray-500 border-b-2 border-transparent hover:text-gray-700 hover:border-gray-300"
              }`}
              onClick={() => setFormType("login")}
            >
              Login
            </button>
            <button 
              className={`py-2 px-4 font-medium ${
                formType === "register" 
                  ? "text-[#4A90E2] border-b-2 border-[#4A90E2]" 
                  : "text-gray-500 border-b-2 border-transparent hover:text-gray-700 hover:border-gray-300"
              }`}
              onClick={() => setFormType("register")}
            >
              Register
            </button>
          </div>

          {formType === "login" ? (
            <form onSubmit={handleLoginSubmit} className="space-y-6">
              {login.isError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {login.error instanceof Error 
                      ? login.error.message 
                      : "An error occurred during login"}
                  </AlertDescription>
                </Alert>
              )}
              
              <div className="space-y-4">
                <div>
                  <Label htmlFor="email">Email address</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Email address"
                    {...loginForm.register("email")}
                    className="mt-1"
                  />
                  {loginForm.formState.errors.email && (
                    <p className="text-sm text-red-500 mt-1">
                      {loginForm.formState.errors.email.message}
                    </p>
                  )}
                </div>
                
                <div>
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Password"
                    {...loginForm.register("password")}
                    className="mt-1"
                  />
                  {loginForm.formState.errors.password && (
                    <p className="text-sm text-red-500 mt-1">
                      {loginForm.formState.errors.password.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <Checkbox id="remember-me" />
                  <label 
                    htmlFor="remember-me" 
                    className="ml-2 block text-sm text-gray-900"
                  >
                    Remember me
                  </label>
                </div>

                <div className="text-sm">
                  <a 
                    href="#" 
                    className="font-medium text-[#4A90E2] hover:text-[#FF6F61]"
                  >
                    Forgot your password?
                  </a>
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full bg-[#4A90E2] hover:bg-blue-700"
                disabled={login.isPending}
              >
                {login.isPending ? (
                  <span className="flex items-center">
                    <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                    Signing in...
                  </span>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-6">
              {register.isError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {register.error instanceof Error 
                      ? register.error.message 
                      : "An error occurred during registration"}
                  </AlertDescription>
                </Alert>
              )}
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="firstName">First name</Label>
                  <Input
                    id="firstName"
                    type="text"
                    placeholder="First name"
                    {...registerForm.register("firstName")}
                    className="mt-1"
                  />
                  {registerForm.formState.errors.firstName && (
                    <p className="text-sm text-red-500 mt-1">
                      {registerForm.formState.errors.firstName.message}
                    </p>
                  )}
                </div>
                
                <div>
                  <Label htmlFor="lastName">Last name</Label>
                  <Input
                    id="lastName"
                    type="text"
                    placeholder="Last name"
                    {...registerForm.register("lastName")}
                    className="mt-1"
                  />
                  {registerForm.formState.errors.lastName && (
                    <p className="text-sm text-red-500 mt-1">
                      {registerForm.formState.errors.lastName.message}
                    </p>
                  )}
                </div>
              </div>
              
              <div>
                <Label htmlFor="reg-email">Email address</Label>
                <Input
                  id="reg-email"
                  type="email"
                  placeholder="Email address"
                  {...registerForm.register("email")}
                  className="mt-1"
                />
                {registerForm.formState.errors.email && (
                  <p className="text-sm text-red-500 mt-1">
                    {registerForm.formState.errors.email.message}
                  </p>
                )}
              </div>
              
              <div>
                <Label htmlFor="reg-password">Password</Label>
                <Input
                  id="reg-password"
                  type="password"
                  placeholder="Password"
                  {...registerForm.register("password")}
                  className="mt-1"
                />
                {registerForm.formState.errors.password && (
                  <p className="text-sm text-red-500 mt-1">
                    {registerForm.formState.errors.password.message}
                  </p>
                )}
              </div>
              
              <div>
                <Label htmlFor="confirm-password">Confirm password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  placeholder="Confirm password"
                  {...registerForm.register("confirmPassword")}
                  className="mt-1"
                />
                {registerForm.formState.errors.confirmPassword && (
                  <p className="text-sm text-red-500 mt-1">
                    {registerForm.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <div className="flex items-center">
                <Checkbox
                  id="terms"
                  required
                />
                <label 
                  htmlFor="terms" 
                  className="ml-2 block text-sm text-gray-900"
                >
                  I agree to the <a href="#" className="text-[#4A90E2] hover:text-[#FF6F61]">Terms of Service</a> and <a href="#" className="text-[#4A90E2] hover:text-[#FF6F61]">Privacy Policy</a>
                </label>
              </div>

              <Button 
                type="submit" 
                className="w-full bg-[#FF6F61] hover:bg-red-500"
                disabled={register.isPending}
              >
                {register.isPending ? (
                  <span className="flex items-center">
                    <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                    Creating Account...
                  </span>
                ) : (
                  "Create Account"
                )}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
