export enum UserRole {
  ADMIN = 'ADMIN',
  LEGISLATOR = 'LEGISLATOR',
}

export enum LawType {
  SECONDARY = 'SECUNDARIA', // 50% + 1
  CONSTITUTIONAL = 'CONSTITUCIONAL', // 75%
}

export enum LawStatus {
  ACTIVE = 'EN VOTACIÓN',
  APPROVED = 'APROBADA',
  REJECTED = 'RECHAZADA',
}

export enum VoteOption {
  FOR = 'A FAVOR',
  AGAINST = 'EN CONTRA',
  ABSTAIN = 'ABSTENCIÓN',
}

export interface User {
  id: string;
  name: string;
  password: string; // Plain text for this RPG simulation as requested
  role: UserRole;
  party: string; // "Organización Política"
  seats: number; // Weight of vote
}

export interface Vote {
  userId: string;
  lawId: string;
  option: VoteOption;
  timestamp: number;
}

export interface Law {
  id: string;
  title: string;
  description: string;
  type: LawType;
  status: LawStatus;
  createdAt: number;
  totalChamberSeats: number; // Snapshot of total seats when law was created (for fairness)
}

export interface SessionData {
  users: User[];
  laws: Law[];
  votes: Vote[];
}