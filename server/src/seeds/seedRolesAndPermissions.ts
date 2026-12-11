import { DEFAULT_ROLE_PERMISSIONS, PERMISSIONS, PermissionKey } from '../constants/permissions';
import { ROLE_DEFINITIONS } from '../constants/roles';
import { PermissionModel } from '../models/Permission.model';
import { RoleModel } from '../models/Role.model';

export async function seedRolesAndPermissions(): Promise<void> {
  const permissionEntries = Object.values(PERMISSIONS).map((key) => {
    const [moduleName, action] = key.split(':');
    return {
      key,
      module: moduleName,
      description: `Allows ${action.replace(/_/g, ' ')} on ${moduleName.replace(/_/g, ' ')}`
    };
  });

  for (const perm of permissionEntries) {
    await PermissionModel.updateOne(
      { key: perm.key },
      { $setOnInsert: perm },
      { upsert: true }
    );
  }

  const allPermissions = await PermissionModel.find().lean();
  const keyToId = new Map<PermissionKey, typeof allPermissions[number]['_id']>();
  for (const perm of allPermissions) {
    keyToId.set(perm.key as PermissionKey, perm._id);
  }

  for (const roleDef of ROLE_DEFINITIONS) {
    const permissionIds = DEFAULT_ROLE_PERMISSIONS[roleDef.code]
      .map((permKey) => keyToId.get(permKey))
      .filter((id): id is NonNullable<typeof id> => Boolean(id));

    await RoleModel.updateOne(
      { code: roleDef.code },
      {
        $set: {
          name: roleDef.name,
          description: roleDef.description,
          isSystemRole: true
        },
        $setOnInsert: {
          permissions: permissionIds
        }
      },
      { upsert: true }
    );
  }
}
