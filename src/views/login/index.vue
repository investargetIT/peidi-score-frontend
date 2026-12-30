<script setup lang="ts">
import Motion from "./utils/motion";
import { useRouter } from "vue-router";
import { message } from "@/utils/message";
import { loginRules } from "./utils/rule";
import { useNav } from "@/layout/hooks/useNav";
import { ElMessage, type FormInstance } from "element-plus";
import { useLayout } from "@/layout/hooks/useLayout";
import { useUserStoreHook } from "@/store/modules/user";
import { initRouter, getTopMenu } from "@/router/utils";
import { bg, avatar, illustration } from "./utils/static";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { ref, reactive, toRaw, onMounted, onBeforeUnmount } from "vue";
import { useDataThemeChange } from "@/layout/hooks/useDataThemeChange";
import { initDingH5RemoteDebug } from "dingtalk-h5-remote-debug";
import {
  getUserInfo,
  register,
  registerMobile,
  getUserSite
} from "../../api/user";
import dayIcon from "@/assets/svg/day.svg?component";
import darkIcon from "@/assets/svg/dark.svg?component";
import Lock from "@iconify-icons/ri/lock-fill";
import User from "@iconify-icons/ri/user-3-fill";
import * as dd from "dingtalk-jsapi";
import { useRoute } from "vue-router";
import { getUserDataSourceApi, getUserCheck } from "@/api/user";
import { updateUserInfo, getEnumTypeList, getUserInfoData } from "@/api/pmApi";
import { storageLocal } from "@pureadmin/utils";
import { UNLOGIN_URL_KEY } from "@/utils/portalLogin";
const route = useRoute();

const DINGTALK_CORP_ID = "dingfc722e531a4125b735c2f4657eb6378f";
const DINGTALK_LOGIN_FREE_DEFAULT_PASSWORD = "Aa123456";
const DINGTALK_LOGIN_FREE_DEFAULT_PASSWORD_ENCRYPTED =
  "U2FsdGVkX1/pC5emPAlvIsXeST8WGcK7+inXwej0YG8cv7GwuSmwuubV2X2h0aZ6";
defineOptions({
  name: "Login"
});
const router = useRouter();
const loading = ref(false);
const ruleFormRef = ref<FormInstance>();

const { initStorage } = useLayout();
initStorage();

const { dataTheme, overallStyle, dataThemeChange } = useDataThemeChange();
dataThemeChange(overallStyle.value);
const { title } = useNav();
initDingH5RemoteDebug();
const siteList = ref([
  // {
  //   label: "杭州",
  //   value: "hangzhou"
  // }
]);
const ruleForm = reactive({
  // username: "taijp@peidibrand.com",
  // password: "Aa123456"
  username: "",
  password: "",
  site: ""
});

const onLogin = async (
  formEl: FormInstance | undefined,
  isDingTalkLogin: boolean = true
) => {
  if (!formEl) return;
  await formEl.validate((valid, fields) => {
    if (valid) {
      loading.value = true;
      const tempInfo = localStorage.getItem("ddUserInfo");

      // 从 ddUserInfo 中获取 mobile 数据
      let mobile = "";
      if (tempInfo) {
        try {
          const ddUserInfo = JSON.parse(tempInfo);
          mobile = ddUserInfo.mobile || "";
          console.log("mobile from ddUserInfo:", mobile);
        } catch (error) {
          console.error("解析 ddUserInfo 失败:", error);
        }
      }

      // 当前必定是钉钉登录环境，因为不是钉钉在onMounted中已经判断过了
      useUserStoreHook()
        .loginByUsername({
          username: ruleForm.username,
          password: DINGTALK_LOGIN_FREE_DEFAULT_PASSWORD_ENCRYPTED
          // site: ruleForm.site || null
        })
        .then(res => {
          if (res.success) {
            // 先获取用户数据源信息 就是user-check接口
            getUserDataSourceApi({ token: res.data }).then(userRes => {
              console.log("res", userRes);
              if (userRes.success) {
                const { data } = userRes;
                localStorage.setItem(
                  "dataSource",
                  JSON.stringify({ ...data, userEmail: ruleForm.username })
                );

                // #region 入职时间逻辑 （如果用户没有入职时间，才去获取）
                if (!storageLocal().getItem("ddUserInfo")?.hired_date) {
                  getUserInfoData({
                    userId: storageLocal()?.getItem("dataSource")?.id
                  }).then(res => {
                    if (res.success) {
                      const { hireDate } = res.data;
                      if (hireDate) {
                        const hireDateTimestamp = new Date(hireDate).getTime();
                        storageLocal().setItem("ddUserInfo", {
                          ...(storageLocal().getItem("ddUserInfo") || {}),
                          hired_date: hireDateTimestamp.toString()
                        });
                      } else {
                        console.log("用户没有入职时间");
                        message("用户没有入职时间，请联系管理员", {
                          type: "error"
                        });
                      }
                      console.log("用户信息:", res.data);
                    } else {
                      message("获取用户信息失败+" + res.msg, { type: "error" });
                      return;
                    }
                  });
                }
                // 初始化用户配置
                initUserInfo();
                // #endregion

                // 使用 Promise.all 并行获取多个枚举类型列表
                Promise.all([
                  getEnumTypeList({ type: "adminUser" }),
                  getEnumTypeList({ type: "esg" }),
                  getUserCheck(res?.data)
                ])
                  .then(([adminUserRes, esgRes, userCheckRes]) => {
                    // 处理 adminUser 枚举结果
                    if (adminUserRes.success) {
                      localStorage.setItem(
                        "adminUserEnum",
                        JSON.stringify(adminUserRes.data)
                      );
                    } else {
                      message("获取管理员列表失败+" + adminUserRes.msg, {
                        type: "error"
                      });
                      return;
                    }

                    // 处理 esg 枚举结果
                    if (esgRes.success) {
                      localStorage.setItem(
                        "esgEnum",
                        JSON.stringify(esgRes.data)
                      );
                    } else {
                      message("获取ESG枚举列表失败+" + esgRes.msg, {
                        type: "error"
                      });
                      return;
                    }

                    // FIXME: esgUserInfo和dataSource是一个东西，应该整合只用dataSource
                    // ESG权限逻辑
                    if (userCheckRes.success) {
                      // 因为动态路由暂时无效，先检查是否存在esgUserInfo，如果不存在则在存入后刷新一次页面，因为权限配置基本不会变
                      // 2025-12-03：动态路由已解决
                      // const isExist =
                      //   localStorage.getItem("esgUserInfo") !== null;
                      localStorage.setItem(
                        "esgUserInfo",
                        JSON.stringify({
                          userid: userCheckRes?.data?.id,
                          site: userCheckRes?.data?.dataSource,
                          dingId: userCheckRes?.data?.dingId
                        })
                      );
                      // if (!isExist) window.location.reload();
                    } else {
                      message(
                        "user-check接口获取用户信息失败+" + userCheckRes.msg,
                        {
                          type: "error"
                        }
                      );
                      return;
                    }

                    // 所有枚举数据获取成功后，进行路由跳转
                    if (route.query.tabName == "worker") {
                      return initRouter().then(() => {
                        router.push({
                          path: "/my/index",
                          query: { tabName: "worker" }
                        });
                      });
                    } else {
                      return initRouter().then(() => {
                        // 钉钉免登：优先回跳未登录前想访问的页面（如直接打开的投票独立项目 /pvote/index）
                        let unLoginUrl: string | null = null;
                        try {
                          unLoginUrl = localStorage.getItem(UNLOGIN_URL_KEY);
                          if (unLoginUrl) {
                            localStorage.removeItem(UNLOGIN_URL_KEY);
                          }
                        } catch {
                          unLoginUrl = null;
                        }
                        const targetPath = unLoginUrl || getTopMenu(true).path;
                        router.push(targetPath).then(() => {
                          message("登录成功", { type: "success" });
                        });
                      });
                    }
                  })
                  .catch(error => {
                    console.error("获取枚举类型列表失败:", error);
                    message("获取枚举类型列表失败" + error, { type: "error" });
                  });
              } else {
                message("获取用户数据失败" + userRes.msg, {
                  type: "error"
                });
              }
            });

            //#region ESG权限逻辑
            // getUserCheck(res?.data).then(res =>
            //   localStorage.setItem(
            //     "esgUserInfo",
            //     JSON.stringify({
            //       userid: res?.data?.id,
            //       site: res?.data?.dataSource
            //     })
            //   )
            // );
            //#endregion
          } else {
            message("登录失败" + res.msg, { type: "error" });
          }
        })
        .finally(() => (loading.value = false));
    }
  });
};

const ddLogin = () => {
  let ddUserEmail = "";
  dd.runtime.permission.requestAuthCode({
    corpId: DINGTALK_CORP_ID, // 企业id
    onSuccess: function (info) {
      console.log(info);
      const { code } = info;

      // 通过该免登授权码可以获取用户身份
      getUserInfo(code)
        .then(res => {
          console.log(res);
          if (res.success) {
            const { data: ddUserInfo } = res;
            console.log("ddUserInfo", ddUserInfo);
            localStorage.setItem("ddUserInfo", JSON.stringify(ddUserInfo));
            const { org_email, name, userid, mobile } = ddUserInfo;

            // 判断是否存在邮箱，决定使用邮箱注册还是手机号注册
            if (org_email) {
              console.log("使用邮箱注册，ddEmail:", org_email);
              // alert("使用邮箱注册，ddEmail:" + `${org_email}`);
              ddUserEmail = org_email;
              ruleForm.username = `${ddUserEmail}`;
              ruleForm.password = DINGTALK_LOGIN_FREE_DEFAULT_PASSWORD;

              // 使用邮箱注册，添加标识
              return register({
                email: org_email,
                emailCode: "",
                password: DINGTALK_LOGIN_FREE_DEFAULT_PASSWORD,
                username: name,
                dingId: userid,
                mobile: mobile
              });
            } else if (mobile) {
              console.log("使用手机号注册，mobile:", mobile);
              // alert("使用手机号注册，mobile:" + `${mobile}`);
              // alert("测试信息:" + JSON.stringify(ddUserInfo));
              ruleForm.username = `${mobile}`;
              ruleForm.password = DINGTALK_LOGIN_FREE_DEFAULT_PASSWORD;

              // 使用手机号注册，添加标识
              return registerMobile({
                mobile,
                mobileCode: "",
                password: DINGTALK_LOGIN_FREE_DEFAULT_PASSWORD,
                username: name,
                dingId: userid
              });
            } else {
              message(
                "获取钉钉用户邮箱和手机号都失败：" + JSON.stringify(res),
                {
                  type: "error"
                }
              );
            }
          } else {
            message("用户注册失败：" + JSON.stringify(res), { type: "error" });
          }
        })
        .then(res => {
          if (res) {
            // 获取当前用户信息来判断注册类型
            const ddUserInfo = JSON.parse(
              localStorage.getItem("ddUserInfo") || "{}"
            );
            const isEmailRegistration = !!ddUserInfo.org_email;

            let registrationSuccess = false;

            if (isEmailRegistration) {
              // 邮箱注册的判断条件
              registrationSuccess =
                res.success ||
                (res.code === 100100002 &&
                  res.msg === "EMAIL_ACCOUNT_ALREADY_EXIST");
              console.log("邮箱注册结果:", res);
            } else {
              // 手机号注册的判断条件
              registrationSuccess =
                res.success ||
                (res.code === 100100003 &&
                  res.msg === "PHONE_ACCOUNT_ALREADY_EXIST");
              console.log("手机号注册结果:", res);
            }

            if (registrationSuccess) {
              // 注册成功，调用登录接口
              console.log("注册成功，开始登录");
              onLogin(ruleFormRef.value);
            } else {
              const registrationType = isEmailRegistration ? "邮箱" : "手机号";
              message(`${registrationType}注册失败：` + JSON.stringify(res), {
                type: "error"
              });
            }
          }
        });
      // .then(res => {
      //   if (res) {
      //     if (res.success) {
      //       localStorage.setItem("token", res.data);

      //       // #region 入职时间逻辑 （如果用户没有入职时间，才去获取）
      //       if (!storageLocal().getItem("ddUserInfo")?.hired_date) {
      //         getUserInfoData({
      //           userId: storageLocal()?.getItem("dataSource")?.id
      //         }).then(res => {
      //           if (res.success) {
      //             const { hireDate } = res.data;
      //             if (hireDate) {
      //               const hireDateTimestamp = new Date(hireDate).getTime();
      //               storageLocal().setItem("ddUserInfo", {
      //                 ...(storageLocal().getItem("ddUserInfo") || {}),
      //                 hired_date: hireDateTimestamp.toString()
      //               });

      //               // 初始化用户配置
      //               initUserInfo();
      //             } else {
      //               console.log("用户没有入职时间");
      //             }
      //             console.log("用户信息:", res.data);
      //           } else {
      //             message("获取用户信息失败", { type: "error" });
      //             return;
      //           }
      //         });
      //       } else {
      //         // 初始化用户配置
      //         initUserInfo();
      //       }
      //       // #endregion

      //       // 登录成功，跳转到指定页面
      //       const urlParams = new URL(window.location.href).searchParams;
      //       window.location.href = urlParams.get("redirect") || "/";
      //     } else {
      //       setErrMsg("用户登录失败：" + JSON.stringify(res));
      //     }
      //   }
      // });
    },
    onFail: function (err) {
      // setErrMsg('获取钉钉免登授权码失败：' + JSON.stringify(err))
      message(JSON.stringify(err), { type: "error" });
    }
  });
};

ddLogin();

const initUserInfo = () => {
  // 初始化用户配置
  updateUserInfo({
    userId: storageLocal()?.getItem("dataSource")?.id,
    fullName: storageLocal()?.getItem("ddUserInfo")?.name,
    email: storageLocal()?.getItem("ddUserInfo")?.org_email,
    hireDateStr: storageLocal()?.getItem("ddUserInfo")?.hired_date,
    avatarUrl: storageLocal()?.getItem("ddUserInfo")?.avatar
  }).then(res => {
    if (res?.success) {
      localStorage.setItem(
        "userInfo",
        JSON.stringify({
          ...res?.data
        })
      );
    }
  });
};

/** 使用公共函数，避免`removeEventListener`失效 */
function onkeypress({ code }: KeyboardEvent) {
  if (["Enter", "NumpadEnter"].includes(code)) {
    onLogin(ruleFormRef.value, false);
  }
}

onMounted(() => {
  // 不在钉钉环境下，跳转到新登录页
  if (!navigator.userAgent.includes("DingTalk")) {
    window.location.href = `${window.location.origin}/#/login_`;
  }

  window.document.addEventListener("keypress", onkeypress);

  // 获取基地信息
  getUserSite().then(res => {
    if (res.success) {
      const { data } = res;
      console.log("siteList", data);
      siteList.value = data;
    }
  });
});

onBeforeUnmount(() => {
  window.document.removeEventListener("keypress", onkeypress);
});
</script>

<template>
  <div class="select-none" v-show="false">
    <img :src="bg" class="wave" />
    <div class="flex-c absolute right-5 top-3">
      <!-- 主题 -->
      <el-switch
        v-model="dataTheme"
        inline-prompt
        :active-icon="dayIcon"
        :inactive-icon="darkIcon"
        @change="dataThemeChange"
      />
    </div>
    <div class="login-container">
      <div class="img">
        <component :is="toRaw(illustration)" />
      </div>
      <div class="login-box">
        <div class="login-form">
          <!-- <avatar class="avatar" /> -->
          <Motion>
            <h2 class="outline-none">{{ title }}</h2>
          </Motion>

          <el-form
            ref="ruleFormRef"
            :model="ruleForm"
            :rules="loginRules"
            size="large"
          >
            <Motion :delay="100">
              <el-form-item
                :rules="[
                  {
                    required: true,
                    message: '请输入账号',
                    trigger: 'blur'
                  }
                ]"
                prop="username"
              >
                <el-input
                  v-model="ruleForm.username"
                  clearable
                  placeholder="账号"
                  :prefix-icon="useRenderIcon(User)"
                />
              </el-form-item>
            </Motion>

            <Motion :delay="150">
              <el-form-item prop="password">
                <el-input
                  v-model="ruleForm.password"
                  clearable
                  show-password
                  placeholder="密码"
                  :prefix-icon="useRenderIcon(Lock)"
                />
              </el-form-item>
            </Motion>

            <Motion :delay="150">
              <el-form-item prop="site">
                <el-select v-model="ruleForm.site" clearable placeholder="基地">
                  <template #prefix>
                    <el-icon size="14" style="margin-right: 2px">
                      <LocationFilled />
                    </el-icon>
                  </template>
                  <el-option
                    v-for="item in siteList"
                    :key="item.id"
                    :label="item.siteName"
                    :value="item.id"
                  />
                </el-select>
              </el-form-item>
            </Motion>

            <Motion :delay="250">
              <el-button
                class="w-full mt-4"
                size="default"
                type="primary"
                :loading="loading"
                @click="onLogin(ruleFormRef, false)"
              >
                登录
              </el-button>
            </Motion>
          </el-form>
        </div>
      </div>
    </div>
  </div>
  <div class="pridi-loader2-container">
    <div class="loader2"></div>
  </div>
</template>

<style scoped>
@import url("@/style/login.css");
</style>

<style lang="scss" scoped>
:deep(.el-input-group__append, .el-input-group__prepend) {
  padding: 0;
}

:deep(.el-select__wrapper) {
  padding: 1px 15px;

  span {
    font-size: 14px;
  }
}

.pridi-loader2-container {
  @keyframes loading-shake {
    0% {
      transform: rotate(-5deg);
    }

    15% {
      transform: rotate(8deg);
    }

    30% {
      transform: rotate(-7deg);
    }

    45% {
      transform: rotate(6deg);
    }

    60% {
      transform: rotate(-4deg);
    }

    75% {
      transform: rotate(3deg);
    }

    90% {
      transform: rotate(-2deg);
    }

    100% {
      transform: rotate(0deg);
    }
  }

  & {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
  }

  .loader2 {
    width: 200px;
    height: 200px;
    background-image: url("@/assets/login/loading.png");
    background-repeat: no-repeat;
    background-position: center;
    background-size: contain;
    transform-origin: center center;
    animation: loading-shake 1.5s ease-in-out infinite;
  }
}
</style>
