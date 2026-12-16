use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum ReputationError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    Unauthorized = 3,
    InvalidInput = 4,
    IssuerNotFound = 5,
    IssuerNotActive = 6,
    IssuerRevoked = 7,
    IssuerNotPermittedForSource = 8,
    RecordAlreadyExists = 9,
    DuplicateSourceRecord = 10,
    RecordNotFound = 11,
    SelfRatingForbidden = 12,
    InvalidOutcomeForSource = 13,
    InvalidPagination = 14,
    AlreadySuperseded = 15,
    ArithmeticOverflow = 16,
}
