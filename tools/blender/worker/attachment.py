"""Seat an uncreased cargo GLB in the worker's jaws in Blender."""

from mathutils import Matrix


def attach_leaf(leaf, socket, pose=None):
    # Seat the upright blade behind the points and slightly below the
    # socket. Blender's Y and Z correspond to glTF -Z and +Y respectively.
    bite = Matrix.Translation((0, 0.022, -0.009))
    if pose is None:
        leaf.parent = socket
        leaf.matrix_basis = bite
    else:
        # The crossing preview freezes each worker at a different stride.
        leaf.matrix_world = pose @ socket.matrix_world @ bite
