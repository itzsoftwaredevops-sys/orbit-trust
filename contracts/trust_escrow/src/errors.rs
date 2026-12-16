use soroban_sdk::contracterror;

/// Standardized error codes for TrustEscrow (300..=399).
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum EscrowError {
    AlreadyInitialized = 300,
    NotInitialized = 301,
    Unauthorized = 302,
    AgreementAlreadyExists = 303,
    AgreementNotFound = 304,
    InvalidStateTransition = 305,
    InvalidAmount = 306,
    InvalidParticipants = 307,
    InvalidDeadline = 308,
    AgreementExpired = 309,
    AgreementNotExpired = 310,
    AlreadyFunded = 311,
    AlreadySettled = 312,
    AlreadyRefunded = 313,
    EvidenceAlreadySubmitted = 314,
    SelfApprovalForbidden = 315,
    InvalidPayoutSplit = 316,
    InvalidInput = 317,
    ArithmeticOverflow = 318,
}
