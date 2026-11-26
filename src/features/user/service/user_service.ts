import api from '../../../core/config/api_manage';
import { API_ROUTES } from '../../../core/const/api_routes';
import type { SuccessResponse } from '../../../core/model/success_response';
import type {
    User,
    UpdateMyProfilePayload,
    UpdateMyProfileResponse,
} from '../model/user_model';
import axios from 'axios';

interface ApiErrorPayload {
    message?: string;
    body?: { message?: string };
    errors?: Array<{ msg?: string; message?: string }>;
}

const extractErrorMessage = (error: unknown, fallback: string): string => {
    if (!axios.isAxiosError<ApiErrorPayload>(error)) {
        return error instanceof Error ? error.message : fallback;
    }
    const body = error.response?.data;
    return (
        body?.message ||
        body?.body?.message ||
        body?.errors?.[0]?.msg ||
        body?.errors?.[0]?.message ||
        fallback
    );
};

/**
 * Obtiene el perfil del usuario autenticado (`GET /api/v1/users/me`).
 */
export const getMyProfile = async (): Promise<User> => {
    try {
        const response = await api.get<SuccessResponse<User> & { body?: { data?: User } }>(
            API_ROUTES.USERS_ME
        );
        const data = response.data.data || response.data.body?.data;
        if (!data) {
            throw new Error('El servidor no devolvió los datos del perfil.');
        }
        return data;
    } catch (error: unknown) {
        throw new Error(extractErrorMessage(error, 'No se pudo cargar el perfil del usuario.'));
    }
};

/**
 * Actualiza el perfil del usuario autenticado (`PATCH /api/v1/users/me`).
 */
export const updateMyProfile = async (
    payload: UpdateMyProfilePayload
): Promise<UpdateMyProfileResponse> => {
    try {
        const response = await api.patch<
            SuccessResponse<UpdateMyProfileResponse> & { body?: { data?: UpdateMyProfileResponse } }
        >(API_ROUTES.USERS_ME, payload);

        const data = response.data.data || response.data.body?.data;
        if (!data || !data.user) {
            throw new Error('El servidor no devolvió el perfil actualizado.');
        }
        return data;
    } catch (error: unknown) {
        throw new Error(
            extractErrorMessage(error, 'No fue posible actualizar la información del perfil.')
        );
    }
};

/**
 * Elimina lógicamente la cuenta del usuario (`DELETE /api/v1/user/:uuid`).
 */
export const deleteUserAccount = async (uuid: string): Promise<void> => {
    try {
        const url = `${API_ROUTES.DELETE_USER}/${encodeURIComponent(uuid)}`;
        await api.delete(url);
    } catch (error: unknown) {
        throw new Error(
            extractErrorMessage(error, 'No fue posible eliminar la cuenta del usuario.')
        );
    }
};

/**
 * Obtiene todos los datos del perfil de un usuario por su UUID.
 */
export const getUserByUuid = async (uuid: string): Promise<User> => {
    try {
        const url = API_ROUTES.USER_BY_ID.replace(':uuid', uuid);
        const response = await api.get(url);
        const result = response.data?.data || response.data?.body?.data;
        if (result) {
            return result as User;
        }
        return await getMyProfile();
    } catch (error: unknown) {
        throw new Error(extractErrorMessage(error, 'No se pudo cargar el perfil del usuario.'));
    }
};
