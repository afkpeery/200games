"""Create the resident surface in Unreal Editor 5.5 before cooking."""
import unreal


def surface(name, skin=False, stage=False):
    folder = "/Game/Materials"
    path = folder + "/" + name
    assets = unreal.EditorAssetLibrary
    if assets.does_asset_exist(path):
        return assets.load_asset(path)
    assets.make_directory(folder)
    material = unreal.AssetToolsHelpers.get_asset_tools().create_asset(
        name, folder, unreal.Material, unreal.MaterialFactoryNew()
    )
    material.set_editor_property("blend_mode", unreal.BlendMode.BLEND_OPAQUE if stage else unreal.BlendMode.BLEND_MASKED)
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
    tint = edit.create_material_expression(material, unreal.MaterialExpressionVectorParameter, -520, -480)
    tint.set_editor_property("parameter_name", "Tint")
    tint.set_editor_property("default_value", unreal.LinearColor(1,1,1,1))
    product = edit.create_material_expression(material, unreal.MaterialExpressionMultiply, -170, -260)
    if not edit.connect_material_expressions(texture,"RGB",product,"A"):
        raise RuntimeError("Cannot wire surface map")
    if not edit.connect_material_expressions(tint,"",product,"B"):
        raise RuntimeError("Cannot wire surface tint")
    if skin:
        material.set_editor_property("shading_model",unreal.MaterialShadingModel.MSM_SUBSURFACE)
        scatter = edit.create_material_expression(material, unreal.MaterialExpressionConstant3Vector, -160, 350)
        scatter.set_editor_property("constant",unreal.LinearColor(.25,.073,.042,1))
        if not edit.connect_material_property(scatter,"",unreal.MaterialProperty.MP_SUBSURFACE_COLOR):
            raise RuntimeError("Cannot wire subsurface color")
    outputs = [(product, "", unreal.MaterialProperty.MP_BASE_COLOR)]
    if stage:
        # Opaque garment and skin zones share one welded surface. Their
        # finish is independent of skin tone and the base costume color.
        def link(src, channel, dst, pin):
            if not edit.connect_material_expressions(src, channel, dst, pin):
                raise RuntimeError("Stage material connection failed for " + pin)

        finish = edit.create_material_expression(
            material, unreal.MaterialExpressionTextureSampleParameter2D, -460, 455
        )
        finish.set_editor_property("parameter_name", "StageFinish")
        finish.set_editor_property("texture", unreal.load_asset("/Engine/EngineResources/DefaultTexture"))
        gloss = edit.create_material_expression(material, unreal.MaterialExpressionLinearInterpolate, 0, 340)
        link(roughness, "", gloss, "A")
        link(finish, "G", gloss, "B")
        link(finish, "B", gloss, "Alpha")
        outputs.extend([(finish, "R", unreal.MaterialProperty.MP_METALLIC),
                        (gloss, "", unreal.MaterialProperty.MP_ROUGHNESS)])
    else:
        outputs.extend([(texture, "A", unreal.MaterialProperty.MP_OPACITY_MASK),
                        (roughness, "", unreal.MaterialProperty.MP_ROUGHNESS)])
    for node, pin, prop in outputs:
        if not edit.connect_material_property(node, pin, prop):
            raise RuntimeError("Resident material connection failed for " + str(prop))
    edit.recompile_material(material)
    if not assets.save_loaded_asset(material, only_if_is_dirty=False):
        raise RuntimeError("Cannot save " + path)
    return material


def build():
    surface("M_Resident")
    surface("M_Skin", skin=True)
    surface("M_SatinStage", stage=True)
