"""Create the performer surface in Unreal Editor 5.5 before cooking."""
import unreal


def build():
    folder = "/Game/Materials"
    path = folder + "/M_Performer"
    assets = unreal.EditorAssetLibrary
    if assets.does_asset_exist(path):
        return assets.load_asset(path)
    assets.make_directory(folder)
    material = unreal.AssetToolsHelpers.get_asset_tools().create_asset(
        "M_Performer", folder, unreal.Material, unreal.MaterialFactoryNew()
    )
    material.set_editor_property("blend_mode", unreal.BlendMode.BLEND_MASKED)
    material.set_editor_property("two_sided", True)
    material.set_editor_property("opacity_mask_clip_value", 0.33)
    edit = unreal.MaterialEditingLibrary
    texture = edit.create_material_expression(
        material, unreal.MaterialExpressionTextureSampleParameter2D, -460, -180
    )
    texture.set_editor_property("parameter_name", "BaseMap")
    texture.set_editor_property("texture", unreal.load_asset("/Engine/EngineResources/DefaultTexture"))
    roughness = edit.create_material_expression(
        material, unreal.MaterialExpressionScalarParameter, -440, 200
    )
    roughness.set_editor_property("parameter_name", "SurfaceRoughness")
    roughness.set_editor_property("default_value", 0.6)
    for node, pin, prop in [
        (texture, "", unreal.MaterialProperty.MP_BASE_COLOR),
        (texture, "A", unreal.MaterialProperty.MP_OPACITY_MASK),
        (roughness, "", unreal.MaterialProperty.MP_ROUGHNESS),
    ]:
        if not edit.connect_material_property(node, pin, prop):
            raise RuntimeError("Performer material connection failed for " + str(prop))
    edit.recompile_material(material)
    if not assets.save_loaded_asset(material, only_if_is_dirty=False):
        raise RuntimeError("Cannot save " + path)
    return material
