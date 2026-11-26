export interface User {
    id?              :string;
    email            :string;
    fullName         :string;
    birthDate        :string | Date;
    profileImageUrl? :string;
    isEmailVerified  :boolean;
    address?         :Address;
    role             :Role;
}

export interface UpdateMyProfilePayload {
    fullName?: string;
    birthDate?: string;
    profileImageUrl?: string;
    currentPassword?: string;
    newPassword?: string;
}

export interface UpdateMyProfileResponse {
    user: User;
    accessToken: string;
}

export interface Address {
    id?             :string;
    street          :string;
    internalNumber? :string;
    externalNumber? :string;
    neighborhood    :string;
    locality        :string;
    municipality    :string;
    state           :string;
    zipCode         :string;
    country         :string;
}

export interface Role {
    name        :string;
    description?:string;
}
