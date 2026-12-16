"""Run inside UE 5.5 PythonScript commandlet before the first play or cook."""
import sys
from pathlib import Path
import unreal

ROOT = Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()))
sys.path.insert(0,str(ROOT / "Scripts"))
import build_people_material

assets = unreal.EditorAssetLibrary
edit = unreal.MaterialEditingLibrary
tools = unreal.AssetToolsHelpers.get_asset_tools()
property_id = unreal.MaterialProperty
folder = "/Game/Materials"


def texture(key):
    path = "/Game/Scans/" + key
    if not assets.does_asset_exist(path):
        task = unreal.AssetImportTask()
        task.set_editor_property("automated", True)
        task.set_editor_property("save", True)
        task.set_editor_property("filename", str(ROOT/"ArtSource"/(key+".png")))
        task.set_editor_property("destination_path", "/Game/Scans")
        tools.import_asset_tasks([task])
    result = assets.load_asset(path)
    if not result:
        raise RuntimeError("Failed importing " + path)
    if key.endswith("Normal"):
        result.set_editor_property("compression_settings", unreal.TextureCompressionSettings.TC_NORMALMAP)
    elif key.endswith("Rough"):
        result.set_editor_property("compression_settings", unreal.TextureCompressionSettings.TC_MASKS)
    result.set_editor_property("srgb", key.endswith("Color"))
    assets.save_loaded_asset(result, only_if_is_dirty=False)
    return result


def make_material(kind):
    name = "M_" + kind
    if assets.does_asset_exist(folder+"/"+name):
        return
    mat = tools.create_asset(name,folder,unreal.Material,unreal.MaterialFactoryNew())
    if not mat:
        raise RuntimeError("Failed creating " + name)
    mat.set_editor_property("used_with_instanced_static_meshes", True)

    def node(cls,x,y,**kwargs):
        result = edit.create_material_expression(mat,cls,x,y)
        for k,v in kwargs.items():
            result.set_editor_property(k,v)
        return result

    def link(src,dst,pin,output=""):
        if not edit.connect_material_expressions(src,output,dst,pin):
            raise RuntimeError("Cannot wire " + name + " to " + pin)

    def bind(src,prop,output=""):
        if not edit.connect_material_property(src,output,prop):
            raise RuntimeError("Cannot wire " + name + " to " + str(prop))

    color = node(unreal.MaterialExpressionVectorParameter,-600,-480,parameter_name="Color",
                 default_value=unreal.LinearColor(1,1,1,1))
    if kind in ("Asphalt","Brick","Concrete","Plaster"):
        world = node(unreal.MaterialExpressionWorldPosition,-1800,180)
        if kind in ("Brick","Plaster"):
            # Keep the brick courses horizontal on all four wall orientations.
            horizontal = node(unreal.MaterialExpressionDotProduct,-1460,10)
            direction = node(unreal.MaterialExpressionConstant3Vector,-1800,0,
                             constant=unreal.LinearColor(1,1,0,1))
            link(world,horizontal,"A")
            link(direction,horizontal,"B")
            vertical = node(unreal.MaterialExpressionComponentMask,-1460,230,r=False,g=False,b=True,a=False)
            link(world,vertical,"")
            coords = node(unreal.MaterialExpressionAppendVector,-1280,0)
            link(horizontal,coords,"A")
            link(vertical,coords,"B")
        else:
            coords = node(unreal.MaterialExpressionComponentMask,-1440,0,r=True,g=True,b=False,a=False)
            link(world,coords,"")
        uv = node(unreal.MaterialExpressionMultiply,-1050,0,const_b=.003 if kind=="Brick" else .002)
        link(coords,uv,"A")

        def sample(channel,sampler,y):
            texture_map = texture("T_"+kind+"_"+channel)
            tex = node(unreal.MaterialExpressionTextureSample,-820,y,texture=texture_map,sampler_type=sampler)
            link(uv,tex,"UVs")
            return tex

        sampler = unreal.MaterialSamplerType
        diffuse = sample("Color",sampler.SAMPLERTYPE_COLOR,-200)
        normal = sample("Normal",sampler.SAMPLERTYPE_NORMAL,150)
        rough = sample("Rough",sampler.SAMPLERTYPE_MASKS,550)
        tint = node(unreal.MaterialExpressionMultiply,-350,-180)
        link(diffuse,tint,"A","RGB")
        link(color,tint,"B")
        bind(tint,property_id.MP_BASE_COLOR)
        bind(normal,property_id.MP_NORMAL,"RGB")
        if kind == "Asphalt":
            wet = node(unreal.MaterialExpressionScalarParameter,-560,900,
                       parameter_name="Wetness",default_value=.8)
            pool = node(unreal.MaterialExpressionLinearInterpolate,-240,500,const_b=.09)
            link(rough,pool,"A","R")
            link(wet,pool,"Alpha")
            bind(pool,property_id.MP_ROUGHNESS)
        else:
            bind(rough,property_id.MP_ROUGHNESS,"R")
    elif kind == "Glow":
        gain = node(unreal.MaterialExpressionMultiply,-320,100,const_b=4.2)
        link(color,gain,"A")
        bind(gain,property_id.MP_EMISSIVE_COLOR)
    elif kind in ("Enamel","Chrome"):
        if kind == "Enamel":
            mat.set_editor_property("two_sided", True)
        bind(color,property_id.MP_BASE_COLOR)
        bind(node(unreal.MaterialExpressionConstant,-190,60,r=.94 if kind=="Chrome" else .24),property_id.MP_METALLIC)
        bind(node(unreal.MaterialExpressionConstant,-190,160,r=.17 if kind=="Chrome" else .28),property_id.MP_ROUGHNESS)
    else:
        mat.set_editor_property("blend_mode", unreal.BlendMode.BLEND_TRANSLUCENT)
        mat.set_editor_property("two_sided", True)
        mat.set_editor_property("translucency_lighting_mode", unreal.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
        bind(color,property_id.MP_BASE_COLOR)
        bind(node(unreal.MaterialExpressionConstant,-210,280,r=.22 if kind=="Glass" else .38),property_id.MP_OPACITY)
        bind(node(unreal.MaterialExpressionConstant,-210,90,r=.14),property_id.MP_ROUGHNESS)
    edit.recompile_material(mat)
    if not assets.save_loaded_asset(mat, only_if_is_dirty=False):
        raise RuntimeError("Cannot save " + name)


assets.make_directory(folder)
assets.make_directory("/Game/Scans")
for kind in ("Glow","Glass","Chrome","Enamel","Asphalt","Brick","Concrete","Plaster"):
    make_material(kind)
build_people_material.build()
unreal.log("Valley materials ready.")
