import { httpService } from "./http.service";
import { clearServerCookies } from "@/utils/authStorage";

type UserLoginParams = {
  employee_id: string;
  password: string;
};

type ForgotPasswordParams = {
  employee_id: string;
  otp_source: "email" | "whatsapp" | "sms";
};

type UpdatePasswordParams = {
  otp: string; //code
  id: string; // temp id from forgot_password response
  employee_id: string;
  new_password: string;
};

type UpdateOwnPasswordParams = {
  current_password: string;
  new_password: string;
};

type UserNameParams = Omit<UserLoginParams, "password">;

export const userLogin = async (payload: UserLoginParams) => {
  const res = await httpService.post(`v1.authentication.user_login`, {
    data: payload,
  });
  // user_login also opens a cookie session; drop it so later calls use only the token.
  await clearServerCookies();
  return res;
};

export const refreshToken = async (payload: { refresh_token: string }) =>
  await httpService.post(`v1.authentication.refresh_token`, {
    data: payload,
  });

export const logout = async () => await httpService.post("v1.authentication.logout");

export const getUserEnrollment = async (payload: UserNameParams) =>
  await httpService.post(`v1.authentication.enrollment_status`, {
    data: payload,
  });

export const getUserFaceEnrollment = async (payload: UserNameParams) =>
    await httpService.post(`v1.utils.enrollment_status`, {
      data: payload,
    });

export const forgotPassword = async (data: ForgotPasswordParams) =>
  await httpService.post("v1.authentication.forgot_password", { data });

export const verifyOtp = async (data: ForgotPasswordParams) =>
  await httpService.post("v1.authentication.verify_otp", { data });

export const updatePassword = async (data: UpdatePasswordParams) =>
  await httpService.post("v1.authentication.change_password", { data });

// Not a guest endpoint: the bearer token is sent and refreshed by http.service.
export const updateOwnPassword = async (data: UpdateOwnPasswordParams) =>
  await httpService.post("v1.authentication.update_own_password", { data });

export default {
  userLogin,
  updateOwnPassword,
  refreshToken,
  logout,
  getUserEnrollment,
  getUserFaceEnrollment,
  verifyOtp,
  forgotPassword,
  updatePassword,
};
