use soroban_sdk::contracterror;

/// Standardized error codes for PolicyManager (200..=299).
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum PolicyError {
    AlreadyInitialized = 200,
    NotInitialized = 201,
    Unauthorized = 202,
    PolicyAlreadyExists = 203,
    PolicyNotFound = 204,
    PolicyRevoked = 205,
    PolicyInactive = 206,
    PolicyNotYetActive = 207,
    PolicyExpired = 208,
    AssetNotAllowed = 209,
    CounterpartyNotAllowed = 210,
    ExceedsPerTxLimit = 211,
    ExceedsCumulativeLimit = 212,
    InvalidAmount = 213,
    InvalidLimits = 214,
    InvalidExpiry = 215,
    ReplayDetected = 216,
    ReservationNotFound = 217,
    ReservationAlreadyFinalized = 218,
    ArithmeticOverflow = 219,
    InvalidInput = 220,
    TooManyCounterparties = 221,
}
