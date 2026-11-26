import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Typography,
    Divider,
    Paper,
    Grid,
    Button,
    Alert,
    AlertTitle,
    CircularProgress,
    Avatar,
    TextField,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Chip,
    IconButton,
    InputAdornment,
    Collapse,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningIcon from '@mui/icons-material/Warning';
import EditIcon from '@mui/icons-material/Edit';
import LockIcon from '@mui/icons-material/Lock';
import LogoutIcon from '@mui/icons-material/Logout';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';

// Servicios y Hooks
import { useAuth } from '../../../auth/hook/use_auth';
import { resendValidationEmail } from '../../../auth/service/auth_service';
import { PASSWORD_REGEX } from '../../../auth/ui/components/register_schema';
import { useUser } from '../../hook/use_user';
import { updateMyProfile, deleteUserAccount } from '../../service/user_service';
import { decodeTokenPayload, clearTokens } from '../../../../core/config/jwt_manage';
import { closeAllActiveConnections } from '../../../../core/config/socket';

const toDateInputValue = (dateValue?: string | Date): string => {
    if (!dateValue) return '';
    const parsed = dateValue instanceof Date ? dateValue : new Date(dateValue);
    if (Number.isNaN(parsed.getTime())) return '';
    return parsed.toISOString().slice(0, 10);
};

const SettingsPage: React.FC = () => {
    const navigate = useNavigate();
    const { user: fullUser, setUser, isLoading: dataLoading, error: dataError, refetch } = useUser();
    const { user: authUser, logout, updateAuthUser } = useAuth();

    const profileFormRef = useRef<HTMLDivElement | null>(null);
    const passwordSectionRef = useRef<HTMLDivElement | null>(null);

    // Estado del formulario editable de perfil (PATCH /api/v1/users/me)
    const [fullName, setFullName] = useState('');
    const [birthDate, setBirthDate] = useState('');
    const [profileImageUrl, setProfileImageUrl] = useState('');

    // Estado de cambio opcional de contraseña
    const [showPasswordSection, setShowPasswordSection] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmNewPassword, setConfirmNewPassword] = useState('');
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);

    // Notificaciones visuales y estado de envío
    const [savingProfile, setSavingProfile] = useState(false);
    const [profileSuccessMsg, setProfileSuccessMsg] = useState<string | null>(null);
    const [profileErrorMsg, setProfileErrorMsg] = useState<string | null>(null);

    // Estado de reenvío de correo de verificación
    const [sendLoading, setSendLoading] = useState(false);
    const [sendStatus, setSendStatus] = useState<'idle' | 'success' | 'error'>('idle');

    // Estado de cierre de sesión y eliminación de cuenta
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isDeletingAccount, setIsDeletingAccount] = useState(false);

    useEffect(() => {
        if (fullUser) {
            setFullName(fullUser.fullName || '');
            setBirthDate(toDateInputValue(fullUser.birthDate));
            setProfileImageUrl(fullUser.profileImageUrl || '');
        }
    }, [fullUser]);

    if (dataLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 5, mt: 10 }}>
                <CircularProgress />
            </Box>
        );
    }

    if (!fullUser) {
        return (
            <Box sx={{ p: 5, maxWidth: 720, mx: 'auto' }}>
                <Alert
                    severity="error"
                    action={
                        <Button color="inherit" size="small" onClick={() => void refetch()}>
                            Reintentar
                        </Button>
                    }
                >
                    {dataError || 'No se encontró información del usuario.'}
                </Alert>
            </Box>
        );
    }

    const isVerified = Boolean(fullUser.isEmailVerified);

    const handleResendEmail = async () => {
        setSendLoading(true);
        setSendStatus('idle');
        try {
            await resendValidationEmail();
            setSendStatus('success');
        } catch {
            setSendStatus('error');
        } finally {
            setSendLoading(false);
        }
    };

    const handleLogout = async () => {
        if (isLoggingOut) return;
        setIsLoggingOut(true);
        try {
            await logout();
        } finally {
            try {
                closeAllActiveConnections();
            } catch {
                // ignore
            }
            try {
                localStorage.clear();
                sessionStorage.clear();
            } catch {
                // ignore
            }
            clearTokens();
            setIsLoggingOut(false);
            navigate('/login', { replace: true });
        }
    };

    const handleFocusProfileForm = () => {
        setProfileErrorMsg(null);
        setProfileSuccessMsg(null);
        profileFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const handleTogglePasswordSection = () => {
        setProfileErrorMsg(null);
        setProfileSuccessMsg(null);
        setShowPasswordSection((prev) => {
            const next = !prev;
            if (next) {
                window.setTimeout(() => {
                    passwordSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 150);
            }
            return next;
        });
    };

    const handleProfileSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setProfileErrorMsg(null);
        setProfileSuccessMsg(null);

        const trimmedName = fullName.trim();
        if (trimmedName.length < 3 || trimmedName.length > 80) {
            setProfileErrorMsg('El nombre completo debe tener entre 3 y 80 caracteres.');
            return;
        }

        if (!birthDate) {
            setProfileErrorMsg('Selecciona una fecha de nacimiento válida.');
            return;
        }

        if (showPasswordSection && (newPassword.length > 0 || confirmNewPassword.length > 0)) {
            if (newPassword.length < 8 || newPassword.length > 16) {
                setProfileErrorMsg('La nueva contraseña debe tener entre 8 y 16 caracteres.');
                return;
            }
            if (!PASSWORD_REGEX.test(newPassword)) {
                setProfileErrorMsg(
                    'La nueva contraseña debe incluir mayúscula, minúscula, número y un carácter especial.'
                );
                return;
            }
            if (newPassword !== confirmNewPassword) {
                setProfileErrorMsg('La confirmación de la nueva contraseña no coincide.');
                return;
            }
        }

        setSavingProfile(true);
        try {
            const result = await updateMyProfile({
                fullName: trimmedName,
                birthDate: new Date(`${birthDate}T00:00:00.000Z`).toISOString(),
                profileImageUrl: profileImageUrl.trim(),
                ...(showPasswordSection && newPassword
                    ? {
                          newPassword,
                          ...(currentPassword ? { currentPassword } : {}),
                      }
                    : {}),
            });

            setUser(result.user);

            const decodedUser = result.accessToken ? decodeTokenPayload(result.accessToken) : null;
            updateAuthUser(
                {
                    ...(decodedUser || {}),
                    fullName: result.user.fullName,
                    profileImageUrl: result.user.profileImageUrl || '',
                },
                result.accessToken
            );

            setCurrentPassword('');
            setNewPassword('');
            setConfirmNewPassword('');
            setProfileSuccessMsg('Perfil actualizado correctamente.');
        } catch (err) {
            setProfileErrorMsg(
                err instanceof Error ? err.message : 'No fue posible actualizar tu perfil.'
            );
        } finally {
            setSavingProfile(false);
        }
    };

    const handleConfirmDeleteAccount = async () => {
        const targetId = fullUser.id || authUser?.uuid;
        if (!targetId) {
            setProfileErrorMsg('No se pudo identificar la cuenta a eliminar.');
            setIsDeleteDialogOpen(false);
            return;
        }

        setIsDeletingAccount(true);
        try {
            await deleteUserAccount(targetId);
            setIsDeleteDialogOpen(false);
            await handleLogout();
        } catch (err) {
            setProfileErrorMsg(
                err instanceof Error ? err.message : 'No fue posible eliminar la cuenta.'
            );
            setIsDeleteDialogOpen(false);
        } finally {
            setIsDeletingAccount(false);
        }
    };

    return (
        <Box sx={{ p: { xs: 1, md: 2 }, maxWidth: 960, width: '100%', mx: 'auto', flexGrow: 1 }}>
            <Typography variant="h4" fontWeight={750} component="h1" gutterBottom>
                Configuración de Perfil
            </Typography>
            <Divider sx={{ mb: 3 }} />

            {/* Tarjeta Resumen del Perfil */}
            <Paper
                elevation={2}
                sx={{
                    p: 3,
                    mb: 4,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 3,
                    borderRadius: 3,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                    {profileImageUrl || fullUser.profileImageUrl ? (
                        <Avatar
                            alt={fullUser.fullName || 'Usuario'}
                            src={profileImageUrl || fullUser.profileImageUrl}
                            sx={{ width: 80, height: 80 }}
                        />
                    ) : (
                        <AccountCircleIcon sx={{ width: 80, height: 80, color: 'primary.main' }} />
                    )}
                    <Box>
                        <Typography variant="h5" fontWeight={700} component="div">
                            {fullUser.fullName || 'Nombre Completo No Definido'}
                        </Typography>
                        <Typography variant="body1" color="text.secondary">
                            {fullUser.email}
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1, flexWrap: 'wrap' }}>
                            <Chip
                                size="small"
                                color="primary"
                                variant="outlined"
                                label={fullUser.role?.name || authUser?.role || 'CUSTOMER'}
                            />
                            {isVerified && (
                                <Typography
                                    variant="caption"
                                    color="success.main"
                                    sx={{ display: 'flex', alignItems: 'center', fontWeight: 600 }}
                                >
                                    <CheckCircleIcon sx={{ fontSize: 15, mr: 0.5 }} /> Correo Verificado
                                </Typography>
                            )}
                        </Box>
                    </Box>
                </Box>
            </Paper>

            {/* Alerta de Verificación de Correo Pendiente */}
            {!isVerified && (
                <Paper
                    elevation={1}
                    sx={{
                        p: 2.5,
                        mb: 4,
                        borderRadius: 3,
                        border: '1px solid',
                        borderColor: 'warning.main',
                        backgroundColor: 'rgba(245, 158, 11, 0.08)',
                    }}
                >
                    <Typography variant="h6" color="warning.dark" sx={{ mb: 1, display: 'flex', alignItems: 'center' }}>
                        <WarningIcon sx={{ mr: 1 }} />
                        Verificación de Correo Pendiente
                    </Typography>
                    <Typography variant="body1" sx={{ mb: 2 }}>
                        Tu cuenta <strong>{fullUser.email}</strong> aún no ha sido verificada. Solicita un nuevo enlace si no lo has recibido.
                    </Typography>

                    {sendStatus === 'success' && (
                        <Alert severity="info" sx={{ mb: 2 }}>
                            Hemos enviado un nuevo enlace de verificación a tu correo.
                        </Alert>
                    )}
                    {sendStatus === 'error' && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                            Error al intentar reenviar el enlace. Por favor, intenta de nuevo más tarde.
                        </Alert>
                    )}

                    <Button
                        variant="contained"
                        color="warning"
                        onClick={handleResendEmail}
                        disabled={sendLoading}
                        startIcon={sendLoading ? <CircularProgress size={20} color="inherit" /> : undefined}
                    >
                        {sendLoading ? 'Enviando...' : 'Reenviar Enlace de Validación'}
                    </Button>
                </Paper>
            )}

            {/* Formulario Editable de Perfil (PATCH /api/v1/users/me) */}
            <Paper
                ref={profileFormRef}
                elevation={2}
                sx={{ p: { xs: 2.5, md: 3.5 }, mb: 4, borderRadius: 3 }}
            >
                <Typography variant="h5" fontWeight={700} gutterBottom>
                    Editar Información Personal
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                    Actualiza tu nombre, fecha de nacimiento, avatar y opcionalmente tu contraseña de acceso.
                </Typography>

                {profileSuccessMsg && (
                    <Alert
                        severity="success"
                        onClose={() => setProfileSuccessMsg(null)}
                        sx={{ mb: 2.5 }}
                    >
                        {profileSuccessMsg}
                    </Alert>
                )}

                {profileErrorMsg && (
                    <Alert
                        severity="error"
                        onClose={() => setProfileErrorMsg(null)}
                        sx={{ mb: 2.5 }}
                    >
                        {profileErrorMsg}
                    </Alert>
                )}

                <Box component="form" onSubmit={handleProfileSubmit} noValidate>
                    <Grid container spacing={2.5}>
                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                                label="Nombre completo"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                fullWidth
                                required
                                disabled={savingProfile}
                            />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                                label="Fecha de nacimiento"
                                type="date"
                                value={birthDate}
                                onChange={(e) => setBirthDate(e.target.value)}
                                fullWidth
                                required
                                disabled={savingProfile}
                                slotProps={{
                                    inputLabel: { shrink: true },
                                    htmlInput: { max: new Date().toISOString().slice(0, 10) },
                                }}
                            />
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <TextField
                                label="URL de Imagen de Perfil (Avatar)"
                                placeholder="https://ejemplo.com/mi-avatar.png"
                                value={profileImageUrl}
                                onChange={(e) => setProfileImageUrl(e.target.value)}
                                fullWidth
                                disabled={savingProfile}
                            />
                        </Grid>
                    </Grid>

                    <Collapse in={showPasswordSection}>
                        <Box ref={passwordSectionRef} sx={{ mt: 3, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                            <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                                Cambio Opcional de Contraseña
                            </Typography>
                            <Grid container spacing={2.5} sx={{ mt: 0.5 }}>
                                <Grid size={{ xs: 12, sm: 4 }}>
                                    <TextField
                                        label="Contraseña actual (opcional)"
                                        type={showCurrentPassword ? 'text' : 'password'}
                                        value={currentPassword}
                                        onChange={(e) => setCurrentPassword(e.target.value)}
                                        fullWidth
                                        disabled={savingProfile}
                                        InputProps={{
                                            endAdornment: (
                                                <InputAdornment position="end">
                                                    <IconButton
                                                        onClick={() => setShowCurrentPassword((v) => !v)}
                                                        edge="end"
                                                    >
                                                        {showCurrentPassword ? (
                                                            <VisibilityOffOutlinedIcon />
                                                        ) : (
                                                            <VisibilityOutlinedIcon />
                                                        )}
                                                    </IconButton>
                                                </InputAdornment>
                                            ),
                                        }}
                                    />
                                </Grid>

                                <Grid size={{ xs: 12, sm: 4 }}>
                                    <TextField
                                        label="Nueva contraseña"
                                        type={showNewPassword ? 'text' : 'password'}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        fullWidth
                                        disabled={savingProfile}
                                        helperText="8–16 caracteres, mayúscula, número y símbolo"
                                        InputProps={{
                                            endAdornment: (
                                                <InputAdornment position="end">
                                                    <IconButton
                                                        onClick={() => setShowNewPassword((v) => !v)}
                                                        edge="end"
                                                    >
                                                        {showNewPassword ? (
                                                            <VisibilityOffOutlinedIcon />
                                                        ) : (
                                                            <VisibilityOutlinedIcon />
                                                        )}
                                                    </IconButton>
                                                </InputAdornment>
                                            ),
                                        }}
                                    />
                                </Grid>

                                <Grid size={{ xs: 12, sm: 4 }}>
                                    <TextField
                                        label="Confirmar nueva contraseña"
                                        type={showNewPassword ? 'text' : 'password'}
                                        value={confirmNewPassword}
                                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                                        fullWidth
                                        disabled={savingProfile}
                                    />
                                </Grid>
                            </Grid>
                        </Box>
                    </Collapse>

                    <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end', gap: 1.5, flexWrap: 'wrap' }}>
                        <Button
                            type="button"
                            variant="outlined"
                            color="secondary"
                            startIcon={<LockIcon />}
                            onClick={handleTogglePasswordSection}
                            disabled={savingProfile}
                        >
                            {showPasswordSection ? 'Ocultar Cambio de Contraseña' : 'Cambiar Contraseña'}
                        </Button>
                        <Button
                            type="submit"
                            variant="contained"
                            color="primary"
                            startIcon={
                                savingProfile ? <CircularProgress size={18} color="inherit" /> : <SaveRoundedIcon />
                            }
                            disabled={savingProfile}
                        >
                            {savingProfile ? 'Guardando cambios…' : 'Guardar Cambios'}
                        </Button>
                    </Box>
                </Box>
            </Paper>

            <Typography variant="h5" fontWeight={700} component="h2" gutterBottom sx={{ mt: 4 }}>
                Acciones de Cuenta
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <Grid container spacing={2.5}>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <Button
                        variant="contained"
                        color="primary"
                        startIcon={<EditIcon />}
                        fullWidth
                        size="large"
                        onClick={handleFocusProfileForm}
                    >
                        Modificar Información
                    </Button>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <Button
                        variant="outlined"
                        color="secondary"
                        startIcon={<LockIcon />}
                        fullWidth
                        size="large"
                        onClick={handleTogglePasswordSection}
                    >
                        {showPasswordSection ? 'Ocultar Cambio de Contraseña' : 'Cambiar Contraseña'}
                    </Button>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <Button
                        variant="contained"
                        color="error"
                        startIcon={<DeleteForeverIcon />}
                        fullWidth
                        size="large"
                        onClick={() => setIsDeleteDialogOpen(true)}
                    >
                        Eliminar Cuenta
                    </Button>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <Button
                        variant="outlined"
                        color="inherit"
                        startIcon={isLoggingOut ? <CircularProgress size={18} color="inherit" /> : <LogoutIcon />}
                        fullWidth
                        size="large"
                        disabled={isLoggingOut}
                        onClick={handleLogout}
                    >
                        {isLoggingOut ? 'Cerrando Sesión…' : 'Cerrar Sesión'}
                    </Button>
                </Grid>
            </Grid>

            {dataError && (
                <Alert severity="error" sx={{ mt: 4 }}>
                    <AlertTitle>Error de Carga de Perfil</AlertTitle>
                    {dataError}
                </Alert>
            )}

            {/* Modal de confirmación para eliminar cuenta */}
            <Dialog open={isDeleteDialogOpen} onClose={() => !isDeletingAccount && setIsDeleteDialogOpen(false)}>
                <DialogTitle fontWeight={700}>¿Eliminar tu cuenta permanentemente?</DialogTitle>
                <DialogContent dividers>
                    <Typography variant="body2" color="text.secondary">
                        Esta acción desactivará tu cuenta ({fullUser.email}) y cerrará todas tus sesiones activas.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setIsDeleteDialogOpen(false)} disabled={isDeletingAccount}>
                        Cancelar
                    </Button>
                    <Button
                        variant="contained"
                        color="error"
                        onClick={handleConfirmDeleteAccount}
                        disabled={isDeletingAccount}
                        startIcon={isDeletingAccount ? <CircularProgress size={18} color="inherit" /> : <DeleteForeverIcon />}
                    >
                        {isDeletingAccount ? 'Eliminando…' : 'Sí, Eliminar Cuenta'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default SettingsPage;
