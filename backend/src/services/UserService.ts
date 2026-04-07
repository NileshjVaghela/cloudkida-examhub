import { userRepository } from '../repositories';
import { UserRole, UserResponse } from '../models';

export class UserService {
  async syncUser(id: string, email: string, role: UserRole): Promise<UserResponse> {
    let user = await userRepository.findById(id);
    if (!user) {
      user = await userRepository.createCognitoUser(id, email, role);
    }
    return { id: user.id, email: user.email, role: user.role, createdAt: user.createdAt, updatedAt: user.updatedAt };
  }

  async getUserById(id: string): Promise<UserResponse> {
    const user = await userRepository.findById(id);
    if (!user) throw new Error('User not found');
    return { id: user.id, email: user.email, role: user.role, createdAt: user.createdAt, updatedAt: user.updatedAt };
  }
}

export const userService = new UserService();
